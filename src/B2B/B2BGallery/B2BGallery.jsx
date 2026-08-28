import React from "react";
import { useNavigate } from "react-router-dom";
import "./B2BGallery.css";
import {
  isStackChooseCreationRoute,
  markStackChooseSession,
} from "../../utils/stackOnboarding";

const B2BGallery = () => {
  const navigate = useNavigate();
  const currentYear = new Date().getFullYear();

  const simpleRoutes = [
    {
      id: 1,
      title: "Choose Auth",
      description:
        "Choose how you'll access BMEssentia - Individual or Institution",
      route: "/auth",
      component: "ChooseAuth",
    },
    {
      id: 2,
      title: "BME Experience",
      description:
        "Welcome to the BMEssentia Experience - Choose how you want to begin",
      route: "/bme-experience",
      component: "BMexperience",
    },
    {
      id: 3,
      title: "Essentia Architect",
      description: "Continue as an Essentia Architect with full year access",
      route: "/bme-architect",
      component: "EssentiaArch",
    },
    {
      id: 4,
      title: "Learn Stack System",
      description: "Learn How the BMEssentia Learning Stack System Works",
      route: "/learn-stack-system",
      component: "LearnStackSystem",
    },
    {
      id: 5,
      title: "Institutional License",
      description:
        "BMEssentia Institutional Licensing - Set the structure behind biomedical engineering education",
      route: "/learn-institutional-license",
      component: "BMEInstituteLicense",
    },
    {
      id: 10,
      title: "Monthly Option",
      description:
        "Choose which monthly option you'd like to start your BMEssentia Experience with",
      route: "/bme-monthly-start",
      component: "MonthlyOption",
    },
    {
      id: 11,
      title: "Institute Request",
      description:
        "Institutional Request Received - Thank you for your interest in institutional licensing",
      route: "/bme-institute-request",
      component: "BMEInstituteRequest",
    },
    {
      id: 14,
      title: "BME Stack interface",
      description: "",
      route: "/bme-stack-interface",
      component: "BMEInstituteRequest",
    },
    {
      id: 15,
      title: "Choose Stack Duration",
      description: "",
      route: "/choose-stack-duration",
      component: "BMEInstituteRequest",
    },
    {
      id: 16,
      title: "BMEssentials",
      description: "",
      route: "/bmessentials-series",
      component: "BMEInstituteRequest",
    },
    {
      id: 17,
      title: "My Subscriptions page",
      description: "",
      route: "/my-sub",
      component: "BMEInstituteRequest",
    },
  ];

  const routesWithQueryParams = [
    {
      id: 6,
      title: "BME Preview",
      description:
        "Your BMEssentia Preview Is Complete - Choose how you want to continue",
      baseRoute: "/bme-preview",
      component: "BMEpreview",
      variations: [
        {
          label: "Default Preview",
          route: "/bme-preview",
          queryParams: null,
        },
        {
          label: "Complete Cycle",
          route: "/bme-preview",
          queryParams: { tab: "complete-cycle" },
        },
      ],
    },
    {
      id: 7,
      title: "BME Cycles",
      description: "30-Day Learning Cycles - Decide how you'd like to continue",
      baseRoute: "/bme-cycles",
      component: "BMECycles",
      variations: [
        {
          label: "Default (First Cycle)",
          route: "/bme-cycles",
          queryParams: null,
        },
        {
          label: "Cycle Two Complete",
          route: "/bme-cycles",
          queryParams: { tab: "cycle-two-complete" },
        },
        {
          label: "Higher (3 Month Complete)",
          route: "/bme-cycles",
          queryParams: { tab: "higher" },
        },
        {
          label: "Monthly Cycle",
          route: "/bme-cycles",
          queryParams: { tab: "montly-cycle" },
        },
      ],
    },
  ];

  const routesWithPathParams = [
    {
      id: 8,
      title: "Stack Ready",
      description: "Your BMEssentia Stack Is Ready - Choose your tier",
      baseRoute: "/stack",
      component: "StackReady",
      variations: [
        {
          label: "Free Trial",
          route: "/stack/freetrial",
        },
        {
          label: "Pre-Built Stack",
          route: "/stack/prebuild-stack",
        },
        {
          label: "Choose Stack",
          route: "/stack/prebuild-stack?tab=choose",
        },
        {
          label: "Edit Stack",
          route: "/stack/prebuild-stack?tab=edit",
        },
      ],
    },
    {
      id: 9,
      title: "Institute Type",
      description: "Institutional Licensing Steps - Multi-step form",
      baseRoute: "/institute",
      component: "InstituteType",
      variations: [
        {
          label: "Step 1",
          route: "/institute/1",
        },
        {
          label: "Step 2",
          route: "/institute/2",
        },
        {
          label: "Step 3",
          route: "/institute/3",
        },
        {
          label: "Step 4",
          route: "/institute/4",
        },
        {
          label: "Step 5",
          route: "/institute/5",
        },
        {
          label: "Step 6",
          route: "/institute/6",
        },
      ],
    },
    {
      id: 12,
      title: "My Stack",
      description:
        "My Stack Interface - View and manage your learning stack progress",
      baseRoute: "/mystack",
      component: "MyStack",
      variations: [
        {
          label: "Cycle 1",
          route: "/mystack/1",
        },
        {
          label: "Cycle 2",
          route: "/mystack/2",
        },
        {
          label: "Cycle 3",
          route: "/mystack/3",
        },
      ],
    },
    {
      id: 13,
      title: "BME Stack interface",
      description: "",
      baseRoute: "/bme-stack-interface",
      component: "MyStack",
      variations: [
        {
          label: "Cycle 1",
          route: "/mystack/1",
        },
        {
          label: "Cycle 2",
          route: "/mystack/2",
        },
        {
          label: "Cycle 3",
          route: "/mystack/3",
        },
      ],
    },
  ];

  const handleNavigate = (route, queryParams = null) => {
    const full =
      queryParams != null
        ? `${route}?${new URLSearchParams(queryParams).toString()}`
        : route;
    try {
      const url = new URL(full, "http://local.invalid");
      if (isStackChooseCreationRoute(url.pathname, url.search)) {
        markStackChooseSession();
      }
    } catch {
      /* ignore */
    }
    navigate(full);
  };

  const SimpleRouteCard = ({ item }) => (
    <div
      className="b2b-gallery-card b2b-gallery-card-clickable"
      onClick={() => handleNavigate(item.route)}
    >
      <div className="b2b-gallery-card-header">
        <div className="b2b-gallery-card-number">{item.id}</div>
        <h3 className="b2b-gallery-card-title">{item.title}</h3>
      </div>
      <p className="b2b-gallery-card-description">{item.description}</p>
      <div className="b2b-gallery-card-footer">
        <span className="b2b-gallery-card-component">{item.component}</span>
        <button
          className="b2b-gallery-card-button"
          onClick={(e) => {
            e.stopPropagation();
            handleNavigate(item.route);
          }}
        >
          Open Page
        </button>
      </div>
    </div>
  );

  const QueryParamCard = ({ item }) => (
    <div className="b2b-gallery-card b2b-gallery-card-variations">
      <div className="b2b-gallery-card-header">
        <div className="b2b-gallery-card-number">{item.id}</div>
        <h3 className="b2b-gallery-card-title">{item.title}</h3>
      </div>
      <p className="b2b-gallery-card-description">{item.description}</p>
      <div className="b2b-gallery-variations-container">
        <div className="b2b-gallery-variations-label">Variations:</div>
        <div className="b2b-gallery-variations-buttons">
          {item.variations.map((variation, idx) => (
            <button
              key={idx}
              className="b2b-gallery-variation-button"
              onClick={() =>
                handleNavigate(variation.route, variation.queryParams)
              }
            >
              {variation.label}
            </button>
          ))}
        </div>
      </div>
      <div className="b2b-gallery-card-footer">
        <span className="b2b-gallery-card-component">{item.component}</span>
      </div>
    </div>
  );

  const PathParamCard = ({ item }) => (
    <div className="b2b-gallery-card b2b-gallery-card-variations">
      <div className="b2b-gallery-card-header">
        <div className="b2b-gallery-card-number">{item.id}</div>
        <h3 className="b2b-gallery-card-title">{item.title}</h3>
      </div>
      <p className="b2b-gallery-card-description">{item.description}</p>
      <div className="b2b-gallery-variations-container">
        <div className="b2b-gallery-variations-label">Variations:</div>
        <div className="b2b-gallery-variations-buttons">
          {item.variations.map((variation, idx) => (
            <button
              key={idx}
              className="b2b-gallery-variation-button"
              onClick={() => handleNavigate(variation.route)}
            >
              {variation.label}
            </button>
          ))}
        </div>
      </div>
      <div className="b2b-gallery-card-footer">
        <span className="b2b-gallery-card-component">{item.component}</span>
      </div>
    </div>
  );

  return (
    <div className="b2b-gallery-container">
      <div className="b2b-gallery-header">
        <h1 className="b2b-gallery-main-title">
          B2B Components <span>Gallery</span>
        </h1>
        <p className="b2b-gallery-subtitle">
          Explore all BMEssentia B2B pages and their variations
        </p>
      </div>

      <div className="b2b-gallery-section">
        <h2 className="b2b-gallery-section-title">Simple Routes</h2>
        <div className="b2b-gallery-grid">
          {simpleRoutes.map((item) => (
            <SimpleRouteCard key={item.id} item={item} />
          ))}
        </div>
      </div>

      <div className="b2b-gallery-section">
        <h2 className="b2b-gallery-section-title">
          Routes with Query Parameters
        </h2>
        <div className="b2b-gallery-grid">
          {routesWithQueryParams.map((item) => (
            <QueryParamCard key={item.id} item={item} />
          ))}
        </div>
      </div>

      <div className="b2b-gallery-section">
        <h2 className="b2b-gallery-section-title">
          Routes with Path Parameters
        </h2>
        <div className="b2b-gallery-grid">
          {routesWithPathParams.map((item) => (
            <PathParamCard key={item.id} item={item} />
          ))}
        </div>
      </div>

      <div className="b2b-gallery-footer">
        <div className="b2b-gallery-footer-text">
          {currentYear} BMEssentia L.L.C, All Rights Reserved.
        </div>
      </div>
    </div>
  );
};

export default B2BGallery;
