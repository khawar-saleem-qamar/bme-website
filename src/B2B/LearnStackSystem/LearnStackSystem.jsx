import React, { useCallback, useLayoutEffect, useRef } from "react";
import "./learn.css";
import arrow from "../assets/arrow.svg";
import DynamicFooter from "../DynamicFooter/DynamicFooter";

const DESIGN_WIDTH = 1850;
const MOBILE_BREAKPOINT = 800;

const LearnStackSystem = ({ disableScale = false }) => {
  const rootRef = useRef(null);
  const contentRef = useRef(null);
  const footerRef = useRef(null);

  const applyLayoutScale = useCallback(() => {
    const root = rootRef.current;
    const content = contentRef.current;
    if (!root) return;

    const clearScale = (el) => {
      el.style.removeProperty("--scale");
    };

    const setScale = (el, value) => {
      el.style.setProperty("--scale", String(Math.max(0.1, value)));
    };

    const viewportWidth = window.innerWidth;
    const useMobileLayout = viewportWidth <= MOBILE_BREAKPOINT;

    if (disableScale) {
      document.documentElement.style.removeProperty("--scale");
      const containerWidth = root.clientWidth;

      if (useMobileLayout || containerWidth <= MOBILE_BREAKPOINT) {
        clearScale(root);
        return;
      }

      setScale(root, Math.min(1, containerWidth / DESIGN_WIDTH));
      return;
    }

    clearScale(root);

    if (useMobileLayout) {
      document.documentElement.style.removeProperty("--scale");
      return;
    }

    const footerHeight = footerRef.current?.offsetHeight ?? 0;
    const availableHeight = Math.max(
      320,
      window.innerHeight - footerHeight - 12,
    );
    const availableWidth = viewportWidth;

    document.documentElement.style.setProperty("--scale", "1");
    const baseHeight = content?.scrollHeight ?? availableHeight;
    const baseWidth = Math.max(content?.scrollWidth ?? 0, DESIGN_WIDTH);

    const scale = Math.min(
      availableWidth / baseWidth,
      availableHeight / baseHeight,
      1,
    );

    setScale(document.documentElement, scale);
  }, [disableScale]);

  useLayoutEffect(() => {
    applyLayoutScale();

    const root = rootRef.current;
    if (!root) {
      window.addEventListener("resize", applyLayoutScale);
      return () => {
        window.removeEventListener("resize", applyLayoutScale);
        document.documentElement.style.removeProperty("--scale");
      };
    }

    const resizeObserver = new ResizeObserver(applyLayoutScale);
    resizeObserver.observe(root);
    window.addEventListener("resize", applyLayoutScale);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", applyLayoutScale);
      document.documentElement.style.removeProperty("--scale");
      root.style.removeProperty("--scale");
    };
  }, [applyLayoutScale]);

  return (
    <div
      ref={rootRef}
      className={`learn_stack_page_root${
        disableScale ? " learn_stack_disable_scale" : ""
      }`}
    >
      <div ref={contentRef} className="bme_learn_stack_mained_gogle">
        <div className="bme_learn_stack_mained">
          <div className="bme_learn_stack_title">
            Learn How the BMEssentia Learning Stack System Works
          </div>
          <div className="bme_learn_Stack_subtitle">
            Biomedical engineering isn’t learned through scattered courses or
            random topics.
            <br /> It’s mastered through structured, connected learning. That’s
            exactly what the BMEssentia Learning Stack System is built to
            deliver.
          </div>
        </div>
        <div className="bme_learn_space_between_mained">
          <div className="bme_learn_space_between">
            <div className="bme_learn_flex_mained_collide">
              <div className="bme_learn_flex_mained_blind bme_max-width_1">
                <div className="bme_learn_flex_mained">
                  <div className="bme_learn_flex">
                    <div className="bme_learn_stack_numbder">1</div>
                    <div className="bme_what_stack">
                      What Is a Learning Stack?
                    </div>
                  </div>
                  <div className="bme_learn_title_set">
                    A learning stack is a focused monthly learning pathway made
                    of:
                  </div>
                </div>
                <div className="bme_learn_dot_contained_col">
                  <div className="bme_learn_dot_contained">
                    <div className="bme_learn_dot"></div>
                    <div className="bme_learn_title_set">
                      Carefully selected BME courses
                    </div>
                  </div>{" "}
                  <div className="bme_learn_dot_contained">
                    <div className="bme_learn_dot"></div>
                    <div className="bme_learn_title_set">
                      Deep-dive medical device breakdowns
                    </div>
                  </div>{" "}
                  <div className="bme_learn_dot_contained">
                    <div className="bme_learn_dot"></div>
                    <div className="bme_learn_title_set">
                      Applied knowledge that builds progressively and logically
                    </div>
                  </div>
                </div>
                <div className="bme_learn_title_set bme_learn_made_centere">
                  Each stack is designed to move you from understanding → <br />
                  application → confidence, without wasting time or overwhelming
                  you.
                </div>
              </div>{" "}
              <div className="bme_learn_flex_mained_blind blink_max_width_set">
                <div className="bme_learn_flex_mained">
                  <div className="bme_learn_flex">
                    <div className="bme_learn_stack_numbder">2</div>
                    <div className="bme_what_stack">
                      Why We Use Learning Stacks
                    </div>
                  </div>
                  <div className="bme_learn_title_set bme_learn_made_centere">
                    Most platforms give you content and leave you to figure out
                    the rest.
                    <br /> BMEssentia does the opposite.
                    <br />
                    Our stack system:
                  </div>
                </div>
                <div className="bme_learn_dot_contained_col">
                  <div className="bme_learn_dot_contained">
                    <div className="bme_learn_dot"></div>
                    <div className="bme_learn_title_set">
                      Removes decision fatigue
                    </div>
                  </div>{" "}
                  <div className="bme_learn_dot_contained">
                    <div className="bme_learn_dot"></div>
                    <div className="bme_learn_title_set">
                      Gives you clear direction from day one
                    </div>
                  </div>{" "}
                  <div className="bme_learn_dot_contained">
                    <div className="bme_learn_dot"></div>
                    <div className="bme_learn_title_set">
                      Ensures everything you study actually connects
                    </div>
                  </div>{" "}
                  <div className="bme_learn_dot_contained">
                    <div className="bme_learn_dot"></div>
                    <div className="bme_learn_title_set">
                      Helps you see real progress every month
                    </div>
                  </div>
                </div>
                <div className="bme_learn_title_set bme_learn_made_centere">
                  You don’t just learn more, you learn with purpose.
                </div>
              </div>
            </div>
            <div className="bme_the_learning_text_mained">
              <div className="bme_the_learning_text">
                The learning stack system isn't about doing more.
              </div>
              <div className="bme_its_about_text">
                It's about learning the right things, in the right order, at the
                right time.
              </div>
            </div>
          </div>
          <div className="bme_learn_flex_mained_blind blink_gap_gone">
            <div className="bme_learn_flex_mained">
              <div className="bme_learn_flex">
                <div className="bme_learn_stack_numbder">3</div>
                <div className="bme_what_stack">How Monthly Learning Works</div>
              </div>
              <div className="bme_learn_title_set bme_learn_made_centere">
                Each month, you create one learning stack.
                <br />
                During that cycle, you:
              </div>
            </div>
            <div className="bme_learn_dot_contained_col">
              <div className="bme_learn_dot_contained">
                <div className="bme_learn_dot"></div>
                <div className="bme_learn_title_set">
                  Study a defined set of courses
                </div>
              </div>{" "}
              <div className="bme_learn_dot_contained">
                <div className="bme_learn_dot"></div>
                <div className="bme_learn_title_set">
                  Explore a curated group of medical devices
                </div>
              </div>{" "}
              <div className="bme_learn_dot_contained">
                <div className="bme_learn_dot"></div>
                <div className="bme_learn_title_set">
                  Build knowledge around a single biomedical engineering focus
                </div>
              </div>{" "}
              <div className="bme_learn_dot_contained">
                <div className="bme_learn_dot"></div>
                <div className="bme_learn_title_set">
                  Track meaningful progress instead of jumping between topics
                </div>
              </div>
            </div>
            <div className="bme_three_months_learning">
              3-Month Learning Structure:
            </div>
            <div className="bme_learn_title_set bme_learn_knight_riders">
              When you choose the 3-month plan, you’re not locking into a single
              learning path, you’re committing to three focused 30-day cycles,
              each with its own strategic choice.
              <br />
              Every month operates as an independent learning cycle where you
              can select a different path: continue a stack, switch to a
              pre-built structure, or design a new custom stack. The commitment
              spans three months, but control resets every 30 days. Structure is
              preserved. Flexibility is intentional. Progress stays cumulative,
              controlled, and deliberate.
            </div>
          </div>
        </div>
        <div className="bme_Container_learniend_collide">
          <div className="bme_Container_learniend">
            <div className="bme_learn_flex_mained_blind blined_color_trim">
              <div className="bme_learn_flex_mained">
                <div className="bme_learn_flex">
                  <div className="bme_learn_stack_numbder">5</div>
                  <div className="bme_what_stack bme_stcked_headings">
                    Designed for How Biomedical Engineers Actually Learn
                  </div>
                </div>
                <div className="bme_learn_title_set bme_learn_made_centere">
                  This system is built for:
                </div>
              </div>
              <div className="bme_learn_dot_contained_col">
                <div className="bme_learn_dot_contained">
                  <div className="bme_learn_dot"></div>
                  <div className="bme_learn_title_set">
                    Students who want structure and clarity
                  </div>
                </div>{" "}
                <div className="bme_learn_dot_contained">
                  <div className="bme_learn_dot"></div>
                  <div className="bme_learn_title_set">
                    Graduates who want real-world confidence
                  </div>
                </div>{" "}
                <div className="bme_learn_dot_contained">
                  <div className="bme_learn_dot"></div>
                  <div className="bme_learn_title_set">
                    Professionals who want focused upskilling
                  </div>
                </div>{" "}
                <div className="bme_learn_dot_contained">
                  <div className="bme_learn_dot"></div>
                  <div className="bme_learn_title_set">
                    Engineers who want mastery, not noise
                  </div>
                </div>
              </div>
              <div className="bme_learn_title_set_fined">
                <div className="bme_learn_title_set">
                  Every stack exists to serve one goal:
                </div>
                <div className="bme_leander_oran">
                  making biomedical engineering understandable, applicable, and
                  actionable.
                </div>
              </div>
            </div>{" "}
            <div className="bme_learn_flex_mained_blind blined_color_trim_cone">
              <div className="bme_learn_flex_mained">
                <div className="bme_learn_flex">
                  <div className="bme_learn_stack_numbder">4</div>
                  <div className="bme_what_stack">
                    Your Options After Each Cycle
                  </div>
                </div>
                <div className="bme_learn_title_set bme_learn_made_centere">
                  When a learning cycle ends, you’re always in control.
                  <br />
                  You can:
                </div>
              </div>
              <div className="bme_learn_dot_contained_col">
                <div className="bme_learn_dot_contained">
                  <div className="bme_learn_dot"></div>
                  <div className="bme_learn_title_set">
                    Continue with the same stack and go deeper
                  </div>
                </div>{" "}
                <div className="bme_learn_dot_contained">
                  <div className="bme_learn_dot"></div>
                  <div className="bme_learn_title_set">
                    Modify your stack to refine your focus
                  </div>
                </div>{" "}
                <div className="bme_learn_dot_contained">
                  <div className="bme_learn_dot"></div>
                  <div className="bme_learn_title_set">
                    Start a new stack and explore a different area of biomedical
                    engineering
                  </div>
                </div>{" "}
                <div className="bme_learn_dot_contained">
                  <div className="bme_learn_dot"></div>
                  <div className="bme_learn_title_set">
                    Or unlock full system access with Architect status
                  </div>
                </div>
              </div>

              <div className="bme_learn_title_set bme_learn_made_centere">
                Nothing is locked. Nothing is wasted. Your progress always
                carries forward.
              </div>
            </div>
          </div>
          <div className="arrow_svg_img">
            <img src={arrow} alt="" />
          </div>
        </div>
      </div>
      {!disableScale && (
        <div ref={footerRef} className="learn_stack_footer_wrap">
          <DynamicFooter />
        </div>
      )}
    </div>
  );
};

export default LearnStackSystem;
