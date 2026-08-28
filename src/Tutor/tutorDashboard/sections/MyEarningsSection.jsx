import { useCallback, useEffect, useMemo, useState } from "react";
import {
    collection,
    getDocs,
    orderBy,
    query,
    where,
} from "firebase/firestore";
import { getFunctions, httpsCallable } from "firebase/functions";
import { auth, firestore } from "../../../firebase";
import "./tutorDashboardSections.css";
import "./myEarningsSection.css";

const TABS = [
    { id: "active-cohorts", label: "Active Cohorts" },
    { id: "earnings-over-time", label: "Earnings Over Time" },
    { id: "previous-payouts", label: "Previous Payouts" },
];

const SUBJECT_SUBCOLLECTIONS = [
    "selectedCourses",
    "selectedDevices",
    "selectedGuides",
];

const CARD_ACCENTS = ["mri", "therapeutic"];

const DEFAULT_CYCLE_DAYS = 30;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

const MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
];

const MONTH_SHORT = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function getUid() {
    return (
        auth.currentUser?.uid ||
        localStorage.getItem("tutorUid") ||
        localStorage.getItem("uid")
    );
}

function toJsDate(value) {
    if (!value) return null;
    if (typeof value?.toDate === "function") {
        try {
            return value.toDate();
        } catch {
            return null;
        }
    }
    if (value instanceof Date) return value;
    if (typeof value === "number") return new Date(value);
    if (typeof value === "string") {
        const d = new Date(value);
        return Number.isNaN(d.getTime()) ? null : d;
    }
    if (typeof value?.seconds === "number") return new Date(value.seconds * 1000);
    return null;
}

function addDays(date, n) {
    const d = new Date(date);
    d.setDate(d.getDate() + n);
    return d;
}

function formatMonthDay(date) {
    if (!date) return "";
    return `${MONTH_NAMES[date.getMonth()]} ${date.getDate()}`;
}

function formatMoney(cents) {
    const dollars = (Number(cents) || 0) / 100;
    return dollars.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

function formatDateTime(value) {
    const d = toJsDate(value);
    if (!d) return "—";
    return d.toLocaleString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
    });
}

function computeChartMax(maxValue) {
    if (!maxValue || maxValue <= 0) return 1000;
    const magnitude = Math.pow(10, Math.floor(Math.log10(maxValue)));
    return Math.ceil(maxValue / magnitude) * magnitude;
}

function normalizePayouts(rawPayouts) {
    if (!Array.isArray(rawPayouts)) return [];
    return rawPayouts
        .map((p) => ({
            studentId: p?.studentId || "",
            studentName: p?.studentName || p?.studentEmail || "Student",
            timestamp: toJsDate(p?.timestamp),
            totalCents:
                typeof p?.totalCents === "number"
                    ? p.totalCents
                    : (Number(p?.priceCents) || 0) + (Number(p?.vatCents) || 0),
        }))
        .filter((p) => p.totalCents >= 0);
}

/**
 * Reads every activated cohort across the tutor's subjects and derives the
 * earnings views from the `studentPayouts` arrays written at subscription time.
 */
function buildCohortEarning(docData, docId, index) {
    const payouts = normalizePayouts(docData.studentPayouts);

    const totalCents =
        typeof docData.studentPayoutsTotalCents === "number"
            ? docData.studentPayoutsTotalCents
            : payouts.reduce((sum, p) => sum + (p.totalCents || 0), 0);

    const uniqueStudents = new Set(
        payouts.map((p) => p.studentId).filter(Boolean)
    ).size;

    const activatedAt =
        toJsDate(docData.cohortActivateTime) ||
        toJsDate(docData.created_at) ||
        null;
    const cycleDays = Number(docData.cycleDays) || DEFAULT_CYCLE_DAYS;
    const endDate = activatedAt ? addDays(activatedAt, cycleDays) : null;
    const payoutWindowEnd = endDate ? addDays(endDate, 3) : null;

    const dateRange =
        activatedAt && endDate
            ? `${formatMonthDay(activatedAt)} – ${formatMonthDay(endDate)}`
            : "Schedule pending";

    const payoutDate = endDate
        ? `${MONTH_NAMES[endDate.getMonth()]} (${endDate.getDate()}-${payoutWindowEnd.getDate()}) ${endDate.getFullYear()}`
        : "—";

    const now = Date.now();
    const isPending = !endDate || endDate.getTime() > now;
    const statusType = isPending ? "pending" : "confirmed";
    const statusMain = isPending
        ? `⏳ Pending – payout on ${endDate ? formatMonthDay(endDate) : "cohort end"}`
        : `Payout on ${formatMonthDay(endDate)}`;
    const statusSub = isPending ? null : "Cohort cycle complete";

    return {
        id: docId,
        accent: CARD_ACCENTS[index % CARD_ACCENTS.length],
        title: docData.subjectName || docData.itemName || "Cohort",
        dateRange,
        studentsEnrolled: String(uniqueStudents || payouts.length || 0),
        totalCents,
        payoutDate,
        statusType,
        statusMain,
        statusSub,
        activatedAt,
        payouts,
    };
}

function ActiveCohortsPanel({ cohorts }) {
    if (!cohorts.length) {
        return (
            <div className="myEarningsPanel">
                <h3 className="myEarningsPanelTitle">
                    Active Cohorts<span>:</span>
                </h3>
                <p className="myEarningsEmpty">
                    No active cohorts yet. Once students subscribe to your activated
                    cohorts, their payouts will appear here.
                </p>
            </div>
        );
    }

    return (
        <div className="myEarningsPanel">
            <h3 className="myEarningsPanelTitle">
                Active Cohorts<span>:</span>
            </h3>
            <div className="myEarningsCohortCards">
                {cohorts.map((cohort) => (
                    <div
                        key={cohort.id}
                        className={`myEarningsCohortCard myEarningsCohortCard--${cohort.accent}`}
                    >
                        <p
                            className={`myEarningsCardTitle myEarningsCardTitle--${cohort.accent}`}
                        >
                            {cohort.title}
                        </p>
                        <p className="myEarningsCardDate">{cohort.dateRange}</p>
                        <p className="myEarningsCardEnrolled">
                            Students enrolled:{" "}
                            <span
                                className={`myEarningsCardEnrolledNum myEarningsCardEnrolledNum--${cohort.accent}`}
                            >
                                {cohort.studentsEnrolled}
                            </span>
                        </p>
                        <p className="myEarningsCardTotal">
                            Total: ${formatMoney(cohort.totalCents)}
                        </p>
                        <p className="myEarningsCardPayout">
                            Payout date: {cohort.payoutDate}
                        </p>
                        <div
                            className={`myEarningsCardStatus myEarningsCardStatus--${cohort.statusType}`}
                        >
                            <p className="myEarningsCardStatusLabel">Status:</p>
                            <p className="myEarningsCardStatusMain">
                                {cohort.statusMain}
                            </p>
                            {cohort.statusSub ? (
                                <p className="myEarningsCardStatusSub">
                                    {cohort.statusSub}
                                </p>
                            ) : null}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

function EarningsOverTimePanel({ cohorts }) {
    const { monthly, totalCents, highest, averageCents, chartMax, yAxisLabels } =
        useMemo(() => {
            const monthlyCents = Array(12).fill(0);
            let total = 0;
            cohorts.forEach((c) => {
                c.payouts.forEach((p) => {
                    total += p.totalCents || 0;
                    if (p.timestamp) {
                        monthlyCents[p.timestamp.getMonth()] += p.totalCents || 0;
                    }
                });
            });

            const monthlyDollars = monthlyCents.map((cents, idx) => ({
                month: MONTH_SHORT[idx],
                value: cents / 100,
            }));

            const maxDollars = Math.max(...monthlyDollars.map((m) => m.value), 0);
            const max = computeChartMax(maxDollars);
            const labels = [];
            for (let i = 5; i >= 0; i -= 1) {
                labels.push(Math.round((max * i) / 5));
            }

            const cohortsWithEarnings = cohorts.filter((c) => c.totalCents > 0);
            const top = cohortsWithEarnings.reduce(
                (best, c) => (c.totalCents > (best?.totalCents ?? -1) ? c : best),
                null
            );
            const avg = cohortsWithEarnings.length
                ? Math.round(total / cohortsWithEarnings.length)
                : 0;

            return {
                monthly: monthlyDollars,
                totalCents: total,
                highest: top,
                averageCents: avg,
                chartMax: max,
                yAxisLabels: labels,
            };
        }, [cohorts]);

    const highestLabel = (() => {
        if (!highest) return "—";
        const when = highest.activatedAt
            ? `${MONTH_NAMES[highest.activatedAt.getMonth()]} ${highest.activatedAt.getFullYear()}`
            : highest.title;
        return `${when} - `;
    })();

    return (
        <div className="myEarningsPanel myEarningsPanel--chart">
            <p className="myEarningsTotalToDate">
                Total earned to date: <span>$</span>
                {formatMoney(totalCents)}
            </p>

            <div className="myEarningsChart">
                <div className="myEarningsChartYAxis">
                    {yAxisLabels.map((label, idx) => (
                        <span key={`${label}-${idx}`}>{label.toLocaleString()}</span>
                    ))}
                </div>
                <div className="myEarningsChartBody">
                    <div className="myEarningsChartGrid">
                        {yAxisLabels.map((label, idx) => (
                            <div
                                key={`${label}-${idx}`}
                                className="myEarningsChartGridLine"
                            />
                        ))}
                    </div>
                    <div className="myEarningsChartBars">
                        {monthly.map((item) => {
                            const heightPct = chartMax
                                ? (item.value / chartMax) * 100
                                : 0;
                            return (
                                <div
                                    key={item.month}
                                    className="myEarningsChartBarCol"
                                >
                                    <div className="myEarningsChartBarTrack">
                                        <div
                                            className="myEarningsChartBar"
                                            style={{ height: `${heightPct}%` }}
                                            title={`${item.month}: $${item.value.toLocaleString(
                                                "en-US",
                                                { minimumFractionDigits: 2 }
                                            )}`}
                                        />
                                    </div>
                                    <span className="myEarningsChartMonth">
                                        {item.month}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            <div className="myEarningsChartFooter">
                <p>
                    Highest Cohort: {highestLabel}
                    <span>$</span>
                    {formatMoney(highest?.totalCents || 0)}
                </p>
                <p>
                    Average Cohort: <span>$</span>
                    {formatMoney(averageCents)}
                </p>
            </div>
        </div>
    );
}

function PayoutSummaryStrip({ pendingCents, paidCents, payoutsEnabled }) {
    return (
        <div className="payoutSummaryStrip">
            <div className="payoutSummaryCard payoutSummaryCard--pending">
                <span className="payoutSummaryLabel">Pending payout (your 65%)</span>
                <span className="payoutSummaryValue">${formatMoney(pendingCents)}</span>
                <span className="payoutSummaryHint">
                    Held until BMEssentia releases your payout.
                </span>
            </div>
            <div className="payoutSummaryCard payoutSummaryCard--paid">
                <span className="payoutSummaryLabel">Paid out to date</span>
                <span className="payoutSummaryValue">${formatMoney(paidCents)}</span>
                <span className="payoutSummaryHint">
                    {payoutsEnabled
                        ? "Sent to your connected account."
                        : "Add your payout account to receive these."}
                </span>
            </div>
        </div>
    );
}

function PayoutAccountModal({
    status,
    statusLoading,
    onStartOnboarding,
    onboardingLoading,
    onClose,
    error,
}) {
    const connected = status?.connected;
    const ready = status?.payoutsEnabled;
    const needsFinish = connected && !ready;

    let stateLabel = "Not set up";
    let stateClass = "payoutModalState--none";
    if (ready) {
        stateLabel = "Ready to receive payouts";
        stateClass = "payoutModalState--ready";
    } else if (needsFinish) {
        stateLabel = "Setup incomplete";
        stateClass = "payoutModalState--pending";
    }

    return (
        <div className="payoutModalOverlay" onClick={onClose}>
            <div className="payoutModal" onClick={(e) => e.stopPropagation()}>
                <button
                    type="button"
                    className="payoutModalClose"
                    onClick={onClose}
                    aria-label="Close"
                >
                    ×
                </button>
                <h3 className="payoutModalTitle">Payout account</h3>
                <p className="payoutModalLead">
                    Add the bank account where you want to receive your payouts.
                    BMEssentia uses Stripe&apos;s secure onboarding — your bank
                    details are entered directly with Stripe and never stored on
                    our servers.
                </p>

                <div className={`payoutModalState ${stateClass}`}>
                    <span className="payoutModalStateDot" />
                    {statusLoading ? "Checking status…" : stateLabel}
                </div>

                {needsFinish ? (
                    <p className="payoutModalNote">
                        You started setup but Stripe still needs a few more
                        details before payouts can be sent. Continue to finish.
                    </p>
                ) : null}

                {error ? <p className="payoutModalError">{error}</p> : null}

                <button
                    type="button"
                    className="payoutModalCta"
                    onClick={onStartOnboarding}
                    disabled={onboardingLoading || statusLoading}
                >
                    {onboardingLoading
                        ? "Opening secure setup…"
                        : ready
                          ? "Update payout details"
                          : needsFinish
                            ? "Finish payout setup"
                            : "Add payout account details"}
                </button>
            </div>
        </div>
    );
}

function TransferSlipModal({ slip, onClose }) {
    if (!slip) return null;
    const items = Array.isArray(slip.items) ? slip.items : [];
    return (
        <div className="payoutModalOverlay" onClick={onClose}>
            <div
                className="payoutSlip"
                onClick={(e) => e.stopPropagation()}
                id="bmePayoutSlip"
            >
                <button
                    type="button"
                    className="payoutModalClose payoutSlipNoPrint"
                    onClick={onClose}
                    aria-label="Close"
                >
                    ×
                </button>
                <div className="payoutSlipHeader">
                    <div className="payoutSlipBrand">
                        <span className="payoutSlipBrandBme">BME</span>
                        <span className="payoutSlipBrandRest">ssentia.</span>
                    </div>
                    <div className="payoutSlipMeta">
                        <p className="payoutSlipTitle">Payout transfer slip</p>
                        <p className="payoutSlipNumber">
                            {slip.slipNumber || slip.id}
                        </p>
                    </div>
                </div>

                <div className="payoutSlipRows">
                    <div className="payoutSlipRow">
                        <span>Paid on</span>
                        <span>{formatDateTime(slip.paidAt || slip.createdAt)}</span>
                    </div>
                    <div className="payoutSlipRow">
                        <span>Payments included</span>
                        <span>{slip.count ?? items.length}</span>
                    </div>
                    <div className="payoutSlipRow">
                        <span>Stripe transfer</span>
                        <span className="payoutSlipMono">
                            {slip.transferId || "—"}
                        </span>
                    </div>
                </div>

                {items.length ? (
                    <table className="payoutSlipTable">
                        <thead>
                            <tr>
                                <th>Student</th>
                                <th>Subject</th>
                                <th>Your share</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.map((it, idx) => (
                                <tr key={it.payoutId || idx}>
                                    <td>{it.studentName || "Student"}</td>
                                    <td>{it.itemName || "—"}</td>
                                    <td>${formatMoney(it.tutorShareCents)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ) : null}

                <div className="payoutSlipTotal">
                    <span>Total transferred</span>
                    <span>${formatMoney(slip.amountCents)}</span>
                </div>

                <button
                    type="button"
                    className="payoutSlipPrint payoutSlipNoPrint"
                    onClick={() => window.print()}
                >
                    Print / Save as PDF
                </button>
            </div>
        </div>
    );
}

function PreviousPayoutsPanel({ batches, loading, onViewSlip }) {
    if (loading) {
        return (
            <div className="myEarningsPanel">
                <p className="myEarningsEmpty">Loading your previous payouts…</p>
            </div>
        );
    }
    if (!batches.length) {
        return (
            <div className="myEarningsPanel">
                <h3 className="myEarningsPanelTitle">
                    Previous Payouts<span>:</span>
                </h3>
                <p className="myEarningsEmpty">
                    No payouts have been released to you yet. Once BMEssentia
                    pays out your pending balance, each transfer slip will appear
                    here.
                </p>
            </div>
        );
    }
    return (
        <div className="myEarningsPanel">
            <h3 className="myEarningsPanelTitle">
                Previous Payouts<span>:</span>
            </h3>
            <div className="previousPayoutsTableWrap">
                <table className="previousPayoutsTable">
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Slip</th>
                            <th>Payments</th>
                            <th>Amount</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {batches.map((b) => (
                            <tr key={b.id}>
                                <td>{formatDateTime(b.paidAt || b.createdAt)}</td>
                                <td className="previousPayoutsSlipNo">
                                    {b.slipNumber || b.id.slice(0, 8)}
                                </td>
                                <td>{b.count ?? (b.items?.length || 0)}</td>
                                <td>${formatMoney(b.amountCents)}</td>
                                <td>
                                    <button
                                        type="button"
                                        className="previousPayoutsViewBtn"
                                        onClick={() => onViewSlip(b)}
                                    >
                                        View slip
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export default function MyEarningsSection() {
    const [activeTab, setActiveTab] = useState("active-cohorts");
    const [cohorts, setCohorts] = useState([]);
    const [isLoading, setIsLoading] = useState(true);

    // Payout account + ledger state
    const [payoutStatus, setPayoutStatus] = useState(null);
    const [statusLoading, setStatusLoading] = useState(true);
    const [showManageModal, setShowManageModal] = useState(false);
    const [onboardingLoading, setOnboardingLoading] = useState(false);
    const [payoutError, setPayoutError] = useState("");
    const [pendingCents, setPendingCents] = useState(0);
    const [paidCents, setPaidCents] = useState(0);
    const [batches, setBatches] = useState([]);
    const [batchesLoading, setBatchesLoading] = useState(true);
    const [activeSlip, setActiveSlip] = useState(null);

    const refreshPayoutStatus = useCallback(async () => {
        const uid = getUid();
        if (!uid) {
            setStatusLoading(false);
            return;
        }
        setStatusLoading(true);
        try {
            const fn = httpsCallable(getFunctions(), "getTutorPayoutStatus");
            const res = await fn({});
            setPayoutStatus(res.data || null);
        } catch (err) {
            console.error("getTutorPayoutStatus failed:", err);
            setPayoutStatus(null);
        } finally {
            setStatusLoading(false);
        }
    }, []);

    const loadLedgerAndBatches = useCallback(async () => {
        const uid = getUid();
        if (!uid) {
            setBatchesLoading(false);
            return;
        }
        try {
            const ledgerSnap = await getDocs(
                query(
                    collection(firestore, "tutorPayouts"),
                    where("tutorId", "==", uid)
                )
            );
            let pending = 0;
            let paid = 0;
            ledgerSnap.forEach((d) => {
                const data = d.data() || {};
                const share = Number(data.tutorShareCents) || 0;
                if (data.status === "paid") paid += share;
                else pending += share;
            });
            setPendingCents(pending);
            setPaidCents(paid);
        } catch (err) {
            console.error("Failed to load payout ledger:", err);
        }

        try {
            let batchSnap;
            try {
                batchSnap = await getDocs(
                    query(
                        collection(firestore, "payoutBatches"),
                        where("tutorId", "==", uid),
                        orderBy("createdAt", "desc")
                    )
                );
            } catch (orderErr) {
                batchSnap = await getDocs(
                    query(
                        collection(firestore, "payoutBatches"),
                        where("tutorId", "==", uid)
                    )
                );
            }
            const list = batchSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
            list.sort((a, b) => {
                const ta = toJsDate(a.createdAt)?.getTime() || 0;
                const tb = toJsDate(b.createdAt)?.getTime() || 0;
                return tb - ta;
            });
            setBatches(list);
        } catch (err) {
            console.error("Failed to load payout batches:", err);
        } finally {
            setBatchesLoading(false);
        }
    }, []);

    useEffect(() => {
        refreshPayoutStatus();
        loadLedgerAndBatches();
    }, [refreshPayoutStatus, loadLedgerAndBatches]);

    // When the tutor returns from Stripe onboarding, open the modal and refresh.
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const payoutParam = params.get("payout");
        if (payoutParam === "return" || payoutParam === "refresh") {
            setShowManageModal(true);
            refreshPayoutStatus();
        }
    }, [refreshPayoutStatus]);

    const handleStartOnboarding = useCallback(async () => {
        setPayoutError("");
        setOnboardingLoading(true);
        try {
            const fn = httpsCallable(
                getFunctions(),
                "createTutorPayoutOnboardingLink"
            );
            const res = await fn({});
            const url = res.data?.url;
            if (url) {
                window.location.href = url;
            } else {
                setPayoutError("Could not start payout setup. Please try again.");
            }
        } catch (err) {
            console.error("createTutorPayoutOnboardingLink failed:", err);
            setPayoutError(
                err?.message ||
                    "Could not start payout setup. Please try again later."
            );
        } finally {
            setOnboardingLoading(false);
        }
    }, []);

    useEffect(() => {
        const uid = getUid();
        if (!uid) {
            setIsLoading(false);
            return undefined;
        }

        let cancelled = false;

        (async () => {
            try {
                const collected = [];

                for (const sub of SUBJECT_SUBCOLLECTIONS) {
                    const subjectSnap = await getDocs(
                        collection(firestore, "tutorAccounts", uid, sub)
                    );

                    const cohortFetches = [];
                    subjectSnap.forEach((subjectDoc) => {
                        cohortFetches.push(
                            getDocs(
                                query(
                                    collection(
                                        firestore,
                                        "tutorAccounts",
                                        uid,
                                        sub,
                                        subjectDoc.id,
                                        "activeCohort"
                                    ),
                                    where("cohortActivated", "==", true)
                                )
                            )
                                .then((cohortSnap) => {
                                    cohortSnap.forEach((cohortDoc) => {
                                        collected.push({
                                            key: `${sub}-${subjectDoc.id}-${cohortDoc.id}`,
                                            data: cohortDoc.data() || {},
                                        });
                                    });
                                })
                                .catch((err) => {
                                    console.error(
                                        `Failed to load activeCohort for ${sub}/${subjectDoc.id}:`,
                                        err
                                    );
                                })
                        );
                    });

                    await Promise.all(cohortFetches);
                }

                if (!cancelled) {
                    // Most recently activated first.
                    collected.sort((a, b) => {
                        const ta = toJsDate(a.data.cohortActivateTime)?.getTime() || 0;
                        const tb = toJsDate(b.data.cohortActivateTime)?.getTime() || 0;
                        return tb - ta;
                    });
                    setCohorts(
                        collected.map((entry, idx) =>
                            buildCohortEarning(entry.data, entry.key, idx)
                        )
                    );
                    setIsLoading(false);
                }
            } catch (err) {
                console.error("Failed to load tutor earnings:", err);
                if (!cancelled) setIsLoading(false);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, []);

    const subtitle =
        activeTab === "earnings-over-time"
            ? "Your monthly earnings per cohort. Paid out on the 1st of every month."
            : activeTab === "previous-payouts"
              ? "Every payout BMEssentia has released to your account, with its transfer slip."
              : "Your monthly earnings per cohort. Paid out at the end of every independent Cohort.";

    const payoutsEnabled = !!payoutStatus?.payoutsEnabled;
    const showSetupBanner = !statusLoading && !payoutsEnabled;

    return (
        <div className="tutorDashboardSection myEarningsSection">
            <div className="myEarningsHeaderRow">
                <div className="myEarningsHeaderCenter">
                    <h2>
                        My Earnings<span>.</span>
                    </h2>
                    <p className="tutorDashboardSectionLead myEarningsLead">
                        {subtitle}
                    </p>
                </div>
                <button
                    type="button"
                    className="myEarningsManageBtn"
                    onClick={() => {
                        setPayoutError("");
                        setShowManageModal(true);
                        refreshPayoutStatus();
                    }}
                >
                    Manage payouts
                </button>
            </div>

            {showSetupBanner ? (
                <div className="payoutSetupBanner">
                    <div className="payoutSetupBannerText">
                        <strong>Add your payout account to get paid.</strong>
                        <span>
                            Your 65% share stays pending until you add the bank
                            account where you want to receive your payouts.
                        </span>
                    </div>
                    <button
                        type="button"
                        className="payoutSetupBannerBtn"
                        onClick={() => {
                            setPayoutError("");
                            setShowManageModal(true);
                            refreshPayoutStatus();
                        }}
                    >
                        Add account details
                    </button>
                </div>
            ) : null}

            <PayoutSummaryStrip
                pendingCents={pendingCents}
                paidCents={paidCents}
                payoutsEnabled={payoutsEnabled}
            />

            <div className="myEarningsTabs">
                {TABS.map((tab) => {
                    const isActive = activeTab === tab.id;
                    const borderClass = isActive
                        ? "myEarningsTab--orange"
                        : "myEarningsTab--blue";

                    return (
                        <button
                            key={tab.id}
                            type="button"
                            className={`myEarningsTab ${borderClass}`}
                            onClick={() => setActiveTab(tab.id)}
                        >
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            {activeTab === "previous-payouts" ? (
                <PreviousPayoutsPanel
                    batches={batches}
                    loading={batchesLoading}
                    onViewSlip={setActiveSlip}
                />
            ) : isLoading ? (
                <div className="myEarningsPanel">
                    <p className="myEarningsEmpty">Loading your earnings…</p>
                </div>
            ) : activeTab === "active-cohorts" ? (
                <ActiveCohortsPanel cohorts={cohorts} />
            ) : (
                <EarningsOverTimePanel cohorts={cohorts} />
            )}

            {showManageModal ? (
                <PayoutAccountModal
                    status={payoutStatus}
                    statusLoading={statusLoading}
                    onStartOnboarding={handleStartOnboarding}
                    onboardingLoading={onboardingLoading}
                    onClose={() => setShowManageModal(false)}
                    error={payoutError}
                />
            ) : null}

            {activeSlip ? (
                <TransferSlipModal
                    slip={activeSlip}
                    onClose={() => setActiveSlip(null)}
                />
            ) : null}
        </div>
    );
}
