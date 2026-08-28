import "./playbuttons.css";
import playStore from "../../assets/playstore.svg";
import appleStore from "../../assets/appleStore.svg";

export default function PlayButtons() {
  return (
    <>
      <div className="playbuttons">
        <div className="playButton1">
          <div className="playButtonImg">
            <img className="skipopen" src={playStore} alt="" />
          </div>
          <div className="playButtonText">
            <p>GET IT ON</p>
            <p>Google Play</p>
          </div>
        </div>
        <div className="playButton1">
          <div className="playButtonImg">
            <img className="skipopen" src={appleStore} alt="" />
          </div>
          <div className="playButtonText">
            <p>GET IT ON</p>
            <p>App Store</p>
          </div>
        </div>
      </div>
    </>
  );
}
