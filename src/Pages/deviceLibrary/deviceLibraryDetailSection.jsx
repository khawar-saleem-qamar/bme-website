import DeviceLibraryDetailSectionHead from "../../Components/deviceLibraryDetail/deviceLibraryDeatilHead/deviceLibraryDetailHead";
import DeviceLibraryDetailedSection from "../../Components/deviceLibraryDetail/deviceLibraryDetailedSection/deviceLibraryDetailedSection";
import DeviceLibraryDetailTabs from "../../Components/deviceLibraryDetail/deviceLibraryDetailTabs/deviceLibraryDetailTab";
import DeviceLibrarySlider from "../../Components/deviceLibraryDetail/deviceLibraryImgSlider/deviceLibraryImgSlider";
import NavBar from "../../Components/Navbar/navbar";
import NavBarImg from "../../Components/Navbar/navbarImg";

export default function DeviceDetailsSectionMain() {
  return (
    <>
      <div className="navbarMain">
        <div className="navbarHomeMax">
          <div className="nabarHomeMain">
            <div className="navbarHome">
              <NavBarImg />
              <div className="navbarHead">
                <NavBar />
              </div>
            </div>
          </div>
        </div>
      </div>
      <DeviceLibraryDetailSectionHead />
      <DeviceLibrarySlider />
      <DeviceLibraryDetailTabs />
      <DeviceLibraryDetailedSection />
    </>
  );
}
