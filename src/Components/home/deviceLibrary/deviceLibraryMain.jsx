import DeviceLeft from "./deviceLeft";
import DeviceRight from "./deviceRight";
import "./deviceLibrary.css";

export default function DeviceLibraryMain() {
  return (
    <>
      <div className="deviceLibraryMain">
        <div className="deviceLibrary">
          <DeviceLeft />
          <DeviceRight />
        </div>
      </div>
    </>
  );
}
