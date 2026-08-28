import "./authHeader.css";
import logo from "../../assets/MainLogo.png";
import playstore from "../../assets/playstore.svg";
import apple from "../../assets/appleIcon.svg";
import { useNavigate } from "react-router-dom";

export default function AuthHeader() {
  const navigate = useNavigate();

  const handleHomeNavigate = () => {
    navigate("/");
  };
  return (
    <>
      <div className="authHeaderMain">
        <div className="authHeader">
          <div className="authHeaderLogo">
            <img
              className="skipopen"
              onClick={handleHomeNavigate}
              src={logo}
              alt="BMEssentia"
              width={1300}
              height={1464}
              decoding="async"
            />
          </div>
          <div className="socialLogin">
            <img className="skipopen" src={playstore} alt="Playstore" />
            <img className="skipopen" src={apple} alt="Apple Store" />
          </div>
        </div>
      </div>
    </>
  );
}
