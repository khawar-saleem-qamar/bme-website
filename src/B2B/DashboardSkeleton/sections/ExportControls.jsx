import React, { useState } from "react";
import { doc, getDocs, collection, getDoc, query, where } from "firebase/firestore";
import { firestore } from "../../../firebase";
import { useEnterpriseFeatureTogglesContext } from "../../../contexts/EnterpriseFeatureTogglesContext";
import { fetchEnterpriseAnalyticsData } from "../../../hooks/useEnterpriseAnalyticsData";
import {
  computeUsageOverTime,
  computeSeatTimeSpentRanking,
} from "../../../utils/instituteAnalyticsEngine";
import jsPDF from "jspdf";
import toast, { Toaster } from "react-hot-toast";
import "../../../userDashbord/seatControl/seatControl.css";
import "./ExportControls.css";

const EXPORT_OPTIONS = [
  { id: "userProgress", label: "User progress" },
  { id: "completionStatus", label: "Completion status" },
  { id: "timeSpent", label: "Time spent" },
  { id: "certificatesIssued", label: "Certificates issued" },
  { id: "snapshotMetrics", label: "Snapshot metrics (seat users, completed courses/devices, quizzes)" },
  { id: "topDevices", label: "Top devices (completions)" },
  { id: "topBmessentials", label: "Top BMEssentials (engagement)" },
  { id: "mostViewedCourses", label: "Most viewed courses" },
  { id: "mostViewedDevices", label: "Most viewed devices" },
  { id: "mostViewedBmessentials", label: "Most viewed BMEssentials" },
  { id: "rankings", label: "Rankings (top courses, top users)" },
  { id: "usageDepth", label: "Usage depth (most-viewed content, time spent)" },
  { id: "usageOverTime", label: "Usage over time" },
];

/**
 * Export controls (Enterprise only). Manual export only. No scheduled exports.
 * Exportable: User progress, Completion status, Time spent, Certificates issued.
 * Formats: CSV, PDF.
 */
export default function ExportControls() {
  const uid = localStorage.getItem("uid");
  const { isEnterprise, featureToggles } = useEnterpriseFeatureTogglesContext();
  const exportEnabled = isEnterprise && featureToggles.exportEnabled === true;

  const [selected, setSelected] = useState(() => {
    const def = {};
    EXPORT_OPTIONS.forEach((opt) => { def[opt.id] = true; });
    return def;
  });
  const [exporting, setExporting] = useState(false);

  const toggle = (id) => {
    setSelected((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const allSelected = EXPORT_OPTIONS.every((opt) => selected[opt.id]);
  const toggleAll = () => {
    const next = {};
    EXPORT_OPTIONS.forEach((opt) => { next[opt.id] = !allSelected; });
    setSelected(next);
  };

  const fetchExportData = async () => {
    if (isEnterprise && uid) {
      const data = await fetchEnterpriseAnalyticsData(uid);
      const {
        rows: rawRows,
        snapshot: exportSnapshot,
        topDevices: exportTopDevices,
        topBmessentials: exportTopBmessentials,
        mostViewedCourses: exportMostViewedCourses,
        mostViewedDevices: exportMostViewedDevices,
        mostViewedBmessentials: exportMostViewedBmessentials,
        rankings: exportRankings,
        usageDepth: exportUsageDepth,
        usageOverTime: exportUsageOverTime,
      } = data;
      const certsByUser = {};
      if (selected.certificatesIssued && rawRows.length > 0) {
        const userIds = rawRows.map((r) => r.userId);
        for (let i = 0; i < userIds.length; i += 10) {
          const chunk = userIds.slice(i, i + 10);
          const certSnap = await getDocs(
            query(collection(firestore, "certificateApplications"), where("userId", "in", chunk))
          );
          certSnap.docs.forEach((d) => {
            const u = d.data().userId;
            if (!certsByUser[u]) certsByUser[u] = [];
            certsByUser[u].push({ ...d.data(), id: d.id });
          });
        }
      }
      const rows = rawRows.map((r) => {
        const certs = certsByUser[r.userId] || [];
        const certsApproved = certs.filter((c) => c.status === "approved");
        const estMinutes =
          Number(r.timeSpentMinutes) ||
          Math.round((Number(r.timeSpentSeconds) || 0) / 60) ||
          (r.completedCoursesCount + r.completedDevicesCount) * 15;
        return {
          userId: r.userId,
          email: r.email,
          accessPath: r.accessPath,
          stackType: r.stackType,
          stackName: r.stackName,
          coursesInStack: r.coursesInStack,
          devicesInStack: r.devicesInStack,
          completedCourses: r.completedCoursesCount,
          completedDevices: r.completedDevicesCount,
          quizzesCompleted: r.quizzesCompleted,
          progressPercent: r.progressPercent,
          estTimeMinutes: estMinutes,
          certificatesCount: certsApproved.length,
          certificatesIssued: certsApproved.map((c) => c.courseTitle || c.id).join("; "),
        };
      });

      // Prefer seat-based real usage series when enterprise helper left them empty
      let usageOverTime = exportUsageOverTime;
      let usageDepth = exportUsageDepth;
      try {
        const seatSnap = await getDocs(
          collection(firestore, "Institutional", uid, "allUsers")
        );
        const seatRows = seatSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        if (!usageOverTime || usageOverTime.length === 0) {
          usageOverTime = computeUsageOverTime(seatRows, 7);
        }
        if (!usageDepth?.timeSpent || usageDepth.timeSpent.length === 0) {
          usageDepth = {
            mostViewed: usageDepth?.mostViewed || [],
            timeSpent: computeSeatTimeSpentRanking(seatRows, 3),
          };
        }
      } catch (_e) {
        /* keep enterprise helper values */
      }

      return {
        rows,
        snapshot: exportSnapshot,
        topDevices: exportTopDevices,
        topBmessentials: exportTopBmessentials,
        mostViewedCourses: exportMostViewedCourses,
        mostViewedDevices: exportMostViewedDevices,
        mostViewedBmessentials: exportMostViewedBmessentials,
        rankings: exportRankings,
        usageDepth,
        usageOverTime,
      };
    }

    const allUsersRef = collection(firestore, "Institutional", uid, "allUsers");
    const allUsersSnap = await getDocs(allUsersRef);
    const userIds = allUsersSnap.docs.map((d) => d.id);
    const userRows = [];
    const certsByUser = {};

    if (selected.certificatesIssued && userIds.length > 0) {
      for (let i = 0; i < userIds.length; i += 10) {
        const chunk = userIds.slice(i, i + 10);
        const certSnap = await getDocs(
          query(collection(firestore, "certificateApplications"), where("userId", "in", chunk))
        );
        certSnap.docs.forEach((d) => {
          const u = d.data().userId;
          if (!certsByUser[u]) certsByUser[u] = [];
          certsByUser[u].push({ ...d.data(), id: d.id });
        });
      }
    }

    const deviceCompCounts = {};
    const bmeCounts = {};
    const courseViewCounts = {};
    const deviceViewCounts = {};
    const bmeViewCounts = {};
    const courseCounts = {};
    const userActivity = [];

    for (const d of allUsersSnap.docs) {
      const userId = d.id;
      const seatData = d.data();
      const userRef = doc(firestore, "users", userId);
      const userSnap = await getDoc(userRef);
      const u = userSnap.exists() ? userSnap.data() : {};
      const courses = u.courses || [];
      const completedDevices = u.completedDevices || [];
      const quizzes = u.mcq_done_quizzes || [];
      const activeCourses = u.activeCourses || [];
      const activeDevices = u.activeDevices || [];
      const savedBme = u.saved_bmessentials || [];
      const estMinutes = (courses.length + completedDevices.length) * 15;
      const certs = certsByUser[userId] || [];
      const certsApproved = certs.filter((c) => c.status === "approved");

      completedDevices.forEach((id) => {
        deviceCompCounts[id] = (deviceCompCounts[id] || 0) + 1;
      });
      savedBme.forEach((item) => {
        const bmId = typeof item === "string" ? item : item?.id || "";
        if (bmId) {
          bmeCounts[bmId] = (bmeCounts[bmId] || 0) + 1;
          bmeViewCounts[bmId] = (bmeViewCounts[bmId] || 0) + 1;
        }
      });
      const allC = new Set([...activeCourses, ...courses]);
      allC.forEach((id) => { courseViewCounts[id] = (courseViewCounts[id] || 0) + 1; });
      courses.forEach((id) => { courseCounts[id] = (courseCounts[id] || 0) + 1; });
      const allD = new Set([...activeDevices, ...completedDevices]);
      allD.forEach((id) => { deviceViewCounts[id] = (deviceViewCounts[id] || 0) + 1; });
      userActivity.push({
        userId,
        email: seatData.email || u.email || userId,
        courses: courses.length,
        devices: completedDevices.length,
      });

      userRows.push({
        userId,
        email: seatData.email || u.email || userId,
        completedCourses: courses.length,
        completedDevices: completedDevices.length,
        quizzesCompleted: quizzes.length,
        estTimeMinutes: estMinutes,
        certificatesCount: certsApproved.length,
        certificatesIssued: certsApproved.map((c) => c.courseTitle || c.id).join("; "),
      });
    }

    const top5 = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const resolveNames = async (entries, collName, nameFields) =>
      Promise.all(
        entries.map(async ([id, count]) => {
          try {
            const ref = doc(firestore, collName, id);
            const snap = await getDoc(ref);
            if (snap.exists()) {
              const d = snap.data();
              const name = nameFields.reduce((acc, f) => acc || d[f], "") || id;
              return { id, name, count };
            }
            return { id, name: id, count };
          } catch (_e) {
            return { id, name: id, count };
          }
        })
      );

    const [topDevices, topBmessentials, mostViewedCourses, mostViewedDevices, mostViewedBmessentials] = await Promise.all([
      resolveNames(top5(deviceCompCounts), "products", ["productName"]),
      resolveNames(top5(bmeCounts), "bmessential_module", ["title", "moduleName"]),
      resolveNames(top5(courseViewCounts), "courses", ["title", "courseTitle"]),
      resolveNames(top5(deviceViewCounts), "products", ["productName"]),
      resolveNames(top5(bmeViewCounts), "bmessential_module", ["title", "moduleName"]),
    ]);
    const topCoursesResolved = await resolveNames(top5(courseCounts), "courses", ["title", "courseTitle"]);
    const topCourses = topCoursesResolved.map(({ id, name, count }) => ({ id, name, count }));
    const topUsers = userActivity.sort((a, b) => (b.courses + b.devices) - (a.courses + a.devices)).slice(0, 5);
    const usageDepthMostViewed = mostViewedCourses.slice(0, 3).map((c) => ({ id: c.id, label: c.name, views: c.count }));
    const seatRows = allUsersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const usageDepthTimeSpent = computeSeatTimeSpentRanking(seatRows, 3);
    const usageOverTime = computeUsageOverTime(seatRows, 7);

    // Prefer real seat time for export rows when available
    const timeBySeat = Object.fromEntries(
      computeSeatTimeSpentRanking(seatRows, seatRows.length).map((r) => [r.id, r.minutes])
    );
    userRows.forEach((row) => {
      if (timeBySeat[row.userId] != null) {
        row.estTimeMinutes = timeBySeat[row.userId];
      }
    });

    return {
      rows: userRows,
      snapshot: {
        seatUsers: userRows.length,
        completedCourses: userRows.reduce((s, r) => s + r.completedCourses, 0),
        completedDevices: userRows.reduce((s, r) => s + r.completedDevices, 0),
        quizzesCompleted: userRows.reduce((s, r) => s + r.quizzesCompleted, 0),
      },
      topDevices,
      topBmessentials,
      mostViewedCourses,
      mostViewedDevices,
      mostViewedBmessentials,
      rankings: { topCourses, topUsers },
      usageDepth: { mostViewed: usageDepthMostViewed, timeSpent: usageDepthTimeSpent },
      usageOverTime,
    };
  };

  const escapeCsv = (v) => {
    const s = String(v ?? "");
    if (s.includes(",") || s.includes('"') || s.includes("\n")) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };

  const exportCsv = async () => {
    if (!exportEnabled || exporting) return;
    setExporting(true);
    toast.loading("Preparing CSV…", { id: "export" });
    try {
      const data = await fetchExportData();
      const rows = data.rows || [];
      const includeProgress = selected.userProgress;
      const includeCompletion = selected.completionStatus;
      const includeTime = selected.timeSpent;
      const includeCerts = selected.certificatesIssued;
      const hasStackColumns = isEnterprise && rows.length > 0 && rows[0].accessPath != null;
      const lines = [];

      if (selected.snapshotMetrics && data.snapshot) {
        lines.push("=== Snapshot metrics ===");
        lines.push(["Metric", "Value"].map(escapeCsv).join(","));
        lines.push(["Seat users", data.snapshot.seatUsers].map(escapeCsv).join(","));
        lines.push(["Completed courses", data.snapshot.completedCourses].map(escapeCsv).join(","));
        lines.push(["Completed devices", data.snapshot.completedDevices].map(escapeCsv).join(","));
        lines.push(["Quizzes completed", data.snapshot.quizzesCompleted].map(escapeCsv).join(","));
        lines.push("");
      }

      if (selected.topDevices && data.topDevices && data.topDevices.length > 0) {
        lines.push("=== Top devices (completions) ===");
        lines.push(["Rank", "Device name", "Completions"].map(escapeCsv).join(","));
        data.topDevices.forEach((d, i) => lines.push([i + 1, d.name, d.count].map(escapeCsv).join(",")));
        lines.push("");
      }
      if (selected.topBmessentials && data.topBmessentials && data.topBmessentials.length > 0) {
        lines.push("=== Top BMEssentials (engagement) ===");
        lines.push(["Rank", "Name", "Users"].map(escapeCsv).join(","));
        data.topBmessentials.forEach((b, i) => lines.push([i + 1, b.name, b.count].map(escapeCsv).join(",")));
        lines.push("");
      }
      if (selected.mostViewedCourses && data.mostViewedCourses && data.mostViewedCourses.length > 0) {
        lines.push("=== Most viewed courses ===");
        lines.push(["Rank", "Course name", "Views"].map(escapeCsv).join(","));
        data.mostViewedCourses.forEach((c, i) => lines.push([i + 1, c.name, c.count].map(escapeCsv).join(",")));
        lines.push("");
      }
      if (selected.mostViewedDevices && data.mostViewedDevices && data.mostViewedDevices.length > 0) {
        lines.push("=== Most viewed devices ===");
        lines.push(["Rank", "Device name", "Views"].map(escapeCsv).join(","));
        data.mostViewedDevices.forEach((d, i) => lines.push([i + 1, d.name, d.count].map(escapeCsv).join(",")));
        lines.push("");
      }
      if (selected.mostViewedBmessentials && data.mostViewedBmessentials && data.mostViewedBmessentials.length > 0) {
        lines.push("=== Most viewed BMEssentials ===");
        lines.push(["Rank", "Name", "Views"].map(escapeCsv).join(","));
        data.mostViewedBmessentials.forEach((b, i) => lines.push([i + 1, b.name, b.count].map(escapeCsv).join(",")));
        lines.push("");
      }
      if (selected.rankings && data.rankings) {
        if (data.rankings.topCourses && data.rankings.topCourses.length > 0) {
          lines.push("=== Rankings – Top courses (completions) ===");
          lines.push(["Rank", "Course name", "Completions"].map(escapeCsv).join(","));
          data.rankings.topCourses.forEach((c, i) => lines.push([i + 1, c.name || c.id, c.count].map(escapeCsv).join(",")));
          lines.push("");
        }
        if (data.rankings.topUsers && data.rankings.topUsers.length > 0) {
          lines.push("=== Rankings – Top users (activity) ===");
          lines.push(["Rank", "Email", "Courses", "Devices"].map(escapeCsv).join(","));
          data.rankings.topUsers.forEach((u, i) => lines.push([i + 1, u.email, u.courses, u.devices].map(escapeCsv).join(",")));
          lines.push("");
        }
      }
      if (selected.usageDepth && data.usageDepth) {
        if (data.usageDepth.mostViewed && data.usageDepth.mostViewed.length > 0) {
          lines.push("=== Usage depth – Most-viewed content ===");
          lines.push(["Content", "Views"].map(escapeCsv).join(","));
          data.usageDepth.mostViewed.forEach((m) => lines.push([m.label, m.views].map(escapeCsv).join(",")));
          lines.push("");
        }
        if (data.usageDepth.timeSpent && data.usageDepth.timeSpent.length > 0) {
          lines.push("=== Usage depth – Time spent (est. min) ===");
          lines.push(["User", "Minutes"].map(escapeCsv).join(","));
          data.usageDepth.timeSpent.forEach((t) => lines.push([t.label, t.minutes].map(escapeCsv).join(",")));
          lines.push("");
        }
      }
      if (selected.usageOverTime && data.usageOverTime && data.usageOverTime.length > 0) {
        lines.push("=== Usage over time ===");
        lines.push(["Period", "Activity"].map(escapeCsv).join(","));
        data.usageOverTime.forEach((row) => lines.push([row.period, row.activity].map(escapeCsv).join(",")));
        lines.push("");
      }

      if ((includeProgress || includeCompletion || includeTime || includeCerts) && rows.length > 0) {
        lines.push("=== Per-user data ===");
        const headers = ["User ID", "Email"];
        if (hasStackColumns) {
          headers.push("Access path", "Stack type", "Stack name", "Courses in stack", "Devices in stack");
        }
        if (includeProgress || includeCompletion) {
          headers.push("Completed courses", "Completed devices", "Quizzes completed");
        }
        if (hasStackColumns) headers.push("Stack progress %");
        if (includeTime) headers.push("Est. time (min)");
        if (includeCerts) headers.push("Certificates count", "Certificates issued");
        lines.push(headers.map(escapeCsv).join(","));
        rows.forEach((r) => {
          const row = [r.userId, r.email];
          if (hasStackColumns) {
            row.push(
              r.accessPath ?? "",
              r.stackType ?? "",
              r.stackName ?? "",
              r.coursesInStack ?? "",
              r.devicesInStack ?? ""
            );
          }
          if (includeProgress || includeCompletion) {
            row.push(r.completedCourses, r.completedDevices, r.quizzesCompleted);
          }
          if (hasStackColumns) row.push(r.progressPercent ?? "—");
          if (includeTime) row.push(r.estTimeMinutes);
          if (includeCerts) row.push(r.certificatesCount, r.certificatesIssued);
          lines.push(row.map(escapeCsv).join(","));
        });
      }

      const csv = lines.join("\n");
      const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `institutional-export-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("CSV downloaded.", { id: "export" });
    } catch (err) {
      console.error(err);
      toast.error("Export failed.", { id: "export" });
    } finally {
      setExporting(false);
    }
  };

  const exportPdf = async () => {
    if (!exportEnabled || exporting) return;
    setExporting(true);
    toast.loading("Preparing PDF…", { id: "export" });
    try {
      const data = await fetchExportData();
      const rows = data.rows || [];
      const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const pageW = pdf.internal.pageSize.getWidth();
      const hasStackColumns = isEnterprise && rows.length > 0 && rows[0].accessPath != null;
      let y = 18;
      const lineH = 6;
      const fontSize = 9;
      const sectionGap = 4;

      const addSectionTitle = (title) => {
        if (y > 170) {
          pdf.addPage("landscape");
          y = 18;
        }
        pdf.setFontSize(11);
        pdf.text(title, 14, y);
        y += lineH + 2;
        pdf.setFontSize(fontSize);
      };

      pdf.setFontSize(14);
      pdf.text("Institutional export – " + new Date().toLocaleDateString(), 14, y);
      y += lineH + 4;

      if (selected.snapshotMetrics && data.snapshot) {
        addSectionTitle("Snapshot metrics");
        pdf.text(`Seat users: ${data.snapshot.seatUsers}`, 14, y); y += lineH;
        pdf.text(`Completed courses: ${data.snapshot.completedCourses}`, 14, y); y += lineH;
        pdf.text(`Completed devices: ${data.snapshot.completedDevices}`, 14, y); y += lineH;
        pdf.text(`Quizzes completed: ${data.snapshot.quizzesCompleted}`, 14, y); y += lineH + sectionGap;
      }
      if (selected.topDevices && data.topDevices && data.topDevices.length > 0) {
        addSectionTitle("Top devices (completions)");
        data.topDevices.forEach((d, i) => {
          if (y > 190) { pdf.addPage("landscape"); y = 18; }
          pdf.text(`${i + 1}. ${(d.name || "").slice(0, 50)} — ${d.count}`, 14, y); y += lineH;
        });
        y += sectionGap;
      }
      if (selected.topBmessentials && data.topBmessentials && data.topBmessentials.length > 0) {
        addSectionTitle("Top BMEssentials (engagement)");
        data.topBmessentials.forEach((b, i) => {
          if (y > 190) { pdf.addPage("landscape"); y = 18; }
          pdf.text(`${i + 1}. ${(b.name || "").slice(0, 50)} — ${b.count}`, 14, y); y += lineH;
        });
        y += sectionGap;
      }
      if (selected.mostViewedCourses && data.mostViewedCourses && data.mostViewedCourses.length > 0) {
        addSectionTitle("Most viewed courses");
        data.mostViewedCourses.forEach((c, i) => {
          if (y > 190) { pdf.addPage("landscape"); y = 18; }
          pdf.text(`${i + 1}. ${(c.name || "").slice(0, 50)} — ${c.count}`, 14, y); y += lineH;
        });
        y += sectionGap;
      }
      if (selected.mostViewedDevices && data.mostViewedDevices && data.mostViewedDevices.length > 0) {
        addSectionTitle("Most viewed devices");
        data.mostViewedDevices.forEach((d, i) => {
          if (y > 190) { pdf.addPage("landscape"); y = 18; }
          pdf.text(`${i + 1}. ${(d.name || "").slice(0, 50)} — ${d.count}`, 14, y); y += lineH;
        });
        y += sectionGap;
      }
      if (selected.mostViewedBmessentials && data.mostViewedBmessentials && data.mostViewedBmessentials.length > 0) {
        addSectionTitle("Most viewed BMEssentials");
        data.mostViewedBmessentials.forEach((b, i) => {
          if (y > 190) { pdf.addPage("landscape"); y = 18; }
          pdf.text(`${i + 1}. ${(b.name || "").slice(0, 50)} — ${b.count}`, 14, y); y += lineH;
        });
        y += sectionGap;
      }
      if (selected.rankings && data.rankings) {
        if (data.rankings.topCourses && data.rankings.topCourses.length > 0) {
          addSectionTitle("Rankings – Top courses");
          data.rankings.topCourses.forEach((c, i) => {
            if (y > 190) { pdf.addPage("landscape"); y = 18; }
            pdf.text(`${i + 1}. ${((c.name || c.id) || "").slice(0, 45)} — ${c.count}`, 14, y); y += lineH;
          });
          y += sectionGap;
        }
        if (data.rankings.topUsers && data.rankings.topUsers.length > 0) {
          addSectionTitle("Rankings – Top users");
          data.rankings.topUsers.forEach((u, i) => {
            if (y > 190) { pdf.addPage("landscape"); y = 18; }
            pdf.text(`${i + 1}. ${(u.email || "").slice(0, 35)} — C:${u.courses} D:${u.devices}`, 14, y); y += lineH;
          });
          y += sectionGap;
        }
      }
      if (selected.usageDepth && data.usageDepth) {
        if (data.usageDepth.mostViewed && data.usageDepth.mostViewed.length > 0) {
          addSectionTitle("Usage depth – Most-viewed content");
          data.usageDepth.mostViewed.forEach((m) => {
            if (y > 190) { pdf.addPage("landscape"); y = 18; }
            pdf.text(`${(m.label || "").slice(0, 50)} — ${m.views} views`, 14, y); y += lineH;
          });
          y += sectionGap;
        }
        if (data.usageDepth.timeSpent && data.usageDepth.timeSpent.length > 0) {
          addSectionTitle("Usage depth – Time spent (est. min)");
          data.usageDepth.timeSpent.forEach((t) => {
            if (y > 190) { pdf.addPage("landscape"); y = 18; }
            pdf.text(`${(t.label || "").slice(0, 40)} — ${t.minutes} min`, 14, y); y += lineH;
          });
          y += sectionGap;
        }
      }
      if (selected.usageOverTime && data.usageOverTime && data.usageOverTime.length > 0) {
        addSectionTitle("Usage over time");
        data.usageOverTime.forEach((row) => {
          if (y > 190) { pdf.addPage("landscape"); y = 18; }
          pdf.text(`${row.period}: ${row.activity}`, 14, y); y += lineH;
        });
        y += sectionGap;
      }

      if ((selected.userProgress || selected.completionStatus || selected.timeSpent || selected.certificatesIssued) && rows.length > 0) {
        addSectionTitle("Per-user data");
        const cols = hasStackColumns
          ? ["Email", "Access path", "Stack", "C", "D", "Q", "Progress%", "Time", "Certs"]
          : ["Email", "Courses", "Devices", "Quizzes", "Time (min)", "Certificates"];
        const colW = hasStackColumns
          ? [38, 32, 28, 10, 10, 10, 14, 14, 12]
          : [45, 18, 18, 18, 22, 28];
        let x = 14;
        cols.forEach((c, i) => {
          pdf.text(c, x, y);
          x += colW[i];
        });
        y += lineH;
        pdf.setDrawColor(200, 200, 200);
        pdf.line(14, y, pageW - 14, y);
        y += lineH;
        for (const r of rows) {
          if (y > 190) {
            pdf.addPage("landscape");
            y = 18;
          }
          x = 14;
          const row = hasStackColumns
            ? [
                (r.email || "").slice(0, 22),
                (r.accessPath || "").slice(0, 18),
                (r.stackName || r.stackType || "").slice(0, 16),
                r.completedCourses,
                r.completedDevices,
                r.quizzesCompleted,
                r.progressPercent != null ? String(r.progressPercent) : "—",
                r.estTimeMinutes,
                r.certificatesCount,
              ]
            : [
                (r.email || "").slice(0, 25),
                r.completedCourses,
                r.completedDevices,
                r.quizzesCompleted,
                r.estTimeMinutes,
                r.certificatesCount,
              ];
          row.forEach((cell, i) => {
            pdf.text(String(cell), x, y);
            x += colW[i];
          });
          y += lineH;
        }
      }

      pdf.save(`institutional-export-${new Date().toISOString().slice(0, 10)}.pdf`);
      toast.success("PDF downloaded.", { id: "export" });
    } catch (err) {
      console.error(err);
      toast.error("Export failed.", { id: "export" });
    } finally {
      setExporting(false);
    }
  };

  if (!isEnterprise) {
    return (
      <div className="exportControls seatControl">
        <div className="seatControl__header">
          <h1 className="seatControl__title">Export</h1>
          <p className="seatControl__subtitle">Export is available for <strong>Enterprise</strong> licenses only.</p>
        </div>
      </div>
    );
  }

  if (!featureToggles.exportEnabled) {
    return (
      <div className="exportControls seatControl">
        <Toaster position="top-center" />
        <div className="seatControl__header">
          <h1 className="seatControl__title">Export</h1>
          <p className="seatControl__subtitle">Enable <strong>Export (CSV / PDF)</strong> in Enterprise settings to use this feature.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="exportControls seatControl">
      <Toaster position="top-center" />
      <div className="seatControl__header">
        <h1 className="seatControl__title">Export</h1>
        <p className="seatControl__subtitle">
          Manual export only. Select data to include, then choose CSV or PDF.
        </p>
      </div>

      <div className="seatControl__listWrap">
        <h2 className="seatControl__listTitle">Exportable data</h2>
        <p className="exportControls__hint">Select which data to include in the export. All data from Analytics can be exported. No scheduled exports — manual only.</p>
        <div className="exportControls__selectAll">
          <label className="exportControls__option">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={toggleAll}
            />
            <span><strong>{allSelected ? "Deselect all" : "Select all"}</strong></span>
          </label>
        </div>
        <div className="exportControls__options">
          {EXPORT_OPTIONS.map((opt) => (
            <label key={opt.id} className="exportControls__option">
              <input
                type="checkbox"
                checked={selected[opt.id] ?? true}
                onChange={() => toggle(opt.id)}
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>

        <div className="exportControls__actions">
          <button
            type="button"
            className="seatControl__generateBtn"
            onClick={exportCsv}
            disabled={exporting}
          >
            {exporting ? "Preparing…" : "Export as CSV"}
          </button>
          <button
            type="button"
            className="seatControl__generateBtn "
            onClick={exportPdf}
            disabled={exporting}
          >
            {exporting ? "Preparing…" : "Export as PDF"}
          </button>
        </div>
      </div>
    </div>
  );
}
