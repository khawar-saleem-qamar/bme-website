import "./authFooter.css";
import { useNavigate } from "react-router-dom";
import { getPrivacyPolicyPath } from "../../utils/privacyPolicyPath";

export default function AuthFooter(){
    const navigate = useNavigate();
    const currentYear = new Date().getFullYear();
    return(
        <>
        <div className="authFooterMain">
            <div className="authFooter">
                <div className="authFooterLinks">
                    <p>
                    Cookie Policy
                    </p>
                    <p
                      style={{ cursor: "pointer" }}
                      onClick={() => navigate(getPrivacyPolicyPath())}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          navigate(getPrivacyPolicyPath());
                        }
                      }}
                    >
                    Privacy policy
                    </p>
                    <p>
                    Terms & conditions
                    </p>
                </div>
                <div className="authFooterCopy">
                    <p>
                    Copyright © {currentYear} BMEssentia L.L.C, All rights reserved.
                    </p>
                </div>
            </div>
        </div>
        </>
    )
}
