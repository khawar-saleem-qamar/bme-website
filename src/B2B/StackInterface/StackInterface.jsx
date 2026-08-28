import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./stack.css";
import knife from "../assets/t.webp";
import DynamicFooter from "../DynamicFooter/DynamicFooter";
import { markStackChooseSession } from "../../utils/stackOnboarding";

const DESIGN_WIDTH = 1750;

const StackInterface = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const updateScale = () => {
      const scaleFactor =
        window.innerWidth <= 800 ? 1 : window.innerWidth / DESIGN_WIDTH;
      document.documentElement.style.setProperty("--scale", String(scaleFactor));
    };

    updateScale();
    window.addEventListener("resize", updateScale);

    return () => {
      window.removeEventListener("resize", updateScale);
      document.documentElement.style.removeProperty("--scale");
    };
  }, []);

  return (
    <div className="stack_interface_page_root">
      <div className="stack_interface_knife_mained_Collide">
        <div className="stack_interface_knife_mained">
          <div className="stack_interface_knife">
            <img src={knife} alt="" />
          </div>
          <div className="stack_interfacet_title">
            My Architect Stack <br /> Interface <span>.</span>
          </div>
        </div>
        <div className="stack_interfacet_title_milk">
          <div className="stack_interfacet_title stack_focus_stack">
            Focus Stack Builder
          </div>{" "}
          <div className="stack_interfacet_title stack_focus_stack_count">
            Optional learning focus{" "}
            <span>stacks to organize your year of full access.</span>
          </div>
        </div>
        <div className="stack_interfacet_title_boom">
          <div className="stack_interfacet_title stack_focus_stack_arc">
            Architect, you have full access to the entire platform.
          </div>
          <div className="arch_interface_dots_tripple">
            <div className="arch_interface_dots"></div>
            <div className="stack_interfacet_title stack_focus_stack_optional">
              Focus Stacks are optional learning containers to help you plan,
              track, and master specific goals.
            </div>
          </div>{" "}
          <div className="arch_interface_dots_tripple">
            <div className="arch_interface_dots"></div>
            <div className="stack_interfacet_title stack_focus_stack_optional">
              You can explore freely, create a Focus Stack to master a specific
              skill or organize a learning goal without limiting <br /> your
              access.
            </div>
          </div>
        </div>
        <div className="stack_interfacet_column_tripple_own">
          <div className="stack_interfacet_column_tripple">
            <div className="stack_interfacet_column">
              <div className="stack_interfacet_title stack_year_glance">
                Your Year at a Glance<span>.</span>
              </div>
              <div className="stack_interface_proper">
                <div className="stack_interfacet_title stack_glance_choose">
                  Courses Studied: <span>X</span>
                </div>{" "}
                <div className="stack_interfacet_title stack_glance_choose">
                  Devices Explored: <span>X</span>
                </div>
                <div className="stack_interfacet_title stack_glance_choose">
                  Focus stacks created: <span>X</span>
                </div>
              </div>
            </div>
            <div className="stack_edit_you_can_mained">
              <div className="stack_edit_you_can">
                You can edit or remove a stack at any time
              </div>
              <div
                className="stack_create_fcous"
                role="button"
                tabIndex={0}
                onClick={() => {
                  markStackChooseSession();
                  navigate("/choose-stack-duration");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    markStackChooseSession();
                    navigate("/choose-stack-duration");
                  }
                }}
              >
                Create a Focus Stack
              </div>
              <div className="stack_create_fcous stack_history_text">
                Stack History
              </div>
            </div>
          </div>
          <div className="stack_edit_you_can yes_edit_Set">
            Focus Stacks are optional. Your access is never limited.
          </div>
        </div>
      </div>
      <DynamicFooter />
    </div>
  );
};

export default StackInterface;