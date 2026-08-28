import "./deviceLibraryDetailTab.css";

export default function DeviceLibraryDetailTabs(){
    return(
        <>
        <div className="deviceDetailTabsMain">
            <div className="deviceDetailTabs">
                <div className="deviceDetailTabsText">
                    <button>
                    Overview
                    </button>
                </div>
                <div className="deviceDetailTabsText">
                    <button>
                    Operations
                    </button>
                </div>
                <div className="deviceDetailTabsText">
                    <button>
                    Importance
                    </button>
                </div>
            </div>
        </div>
        </>
    )
}