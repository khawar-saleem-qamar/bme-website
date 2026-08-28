import { useParams } from "react-router-dom";
import DashboardSkeleton from "../DashboardSkeleton/DashboardSkeleton";

const ENTERPRISE_COLOR = "#006efd";

const advancedTheme = {
  primary: "var(--secondColor)",
  sidebarActive: "var(--secondColor)",
  sidebarBtnBorder: "var(--secondColor)",
  cardShadow: "var(--secondColor)",
  cardAlt1: "var(--secondColor)",
  cardAlt2: "var(--secondColor)",
  cardAlt3: "var(--secondColor)",
  bg: "#001221",
};

const enterpriseTheme = {
  primary: ENTERPRISE_COLOR,
  sidebarActive: ENTERPRISE_COLOR,
  sidebarBtnBorder: ENTERPRISE_COLOR,
  cardShadow: ENTERPRISE_COLOR,
  cardAlt1: ENTERPRISE_COLOR,
  cardAlt2: ENTERPRISE_COLOR,
  cardAlt3: ENTERPRISE_COLOR,
  bg: "#001221",
};

export default function NewDashbaoard() {
  const { license } = useParams();
  const isEnterprise = (license || "").toLowerCase() === "enterprise";
  const theme = isEnterprise ? enterpriseTheme : advancedTheme;

  return <DashboardSkeleton theme={theme} />;
}