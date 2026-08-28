import AuthHeader from "../authHeader/authHeader";
import SignUpForm from "./signUpForm/signUpForm";
import SignUpSlider from "./signUpSlider/signUpSlider";
import "./signUp.css";
import AuthFooter from "../authFooter/authFooter";
import TasteReturnFab from "../../Components/TasteReturnFab/TasteReturnFab";

export default function SignUpMain() {
  return (
    <>
    <AuthHeader />
      <div className="signUpMain">
        <div className="signUp">
          <div className="signUpLeft">
            <SignUpSlider />
          </div>
          <div className="signUpRight">
            <SignUpForm />
          </div>
        </div>
      </div>
      <TasteReturnFab />
    </>
  );
}
