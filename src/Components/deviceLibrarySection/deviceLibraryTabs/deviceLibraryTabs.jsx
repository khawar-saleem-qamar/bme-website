import { useState, useEffect } from "react";
import { collection, getDocs } from "firebase/firestore";
import { firestore } from "../../../firebase";
import "./deviceLibraryTabs.css";

export default function DeviceLibraryTabs({ onTabChange }) {
    const [activeTab, setActiveTab] = useState("All");
    const [categories, setCategories] = useState([]);
    const [isLoading, setIsLoading] = useState(true);

    // Define the desired category order
    const categoryOrder = [
        "Priority of necessity",
        "Technical complexity",
        "Ease of use ",
        "Radiology",
        "Therapeutic",
        "Orthopedics",
        "Cardiology",
        "Neurology",
        "Monitoring & Diagnostics",
        "General/Support Systems"
    ];

    useEffect(() => {
        const fetchCategories = async () => {
            setIsLoading(true);
            try {
                const querySnapshot = await getDocs(collection(firestore, "productCategories"));
                const categoryList = querySnapshot.docs.map(doc => ({
                    id: doc.id,
                    name: doc.data().category
                }));
                // Sort categories based on the defined order
                const sortedCategories = categoryList.sort((a, b) => {
                    const indexA = categoryOrder.indexOf(a.name);
                    const indexB = categoryOrder.indexOf(b.name);
                    return indexA - indexB;
                });
                setCategories(sortedCategories);
                console.log("Fetched and sorted categories: ", sortedCategories);
            } catch (error) {
                console.error("Error fetching categories: ", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchCategories();
    }, []);

    const handleTabClick = (tabName) => {
        setActiveTab(tabName);
        if (onTabChange) {
            onTabChange(tabName);
        }
    };

    return (
        <div className="deviceLibraryTabsMain">
            <div className="deviceLibraryTabs">
                {/* Static "All" tab */}
                <div className="courseSearchTabs" style={{ marginRight: "15px", marginBottom: "19px", marginLeft: "15px" }}>
                    <button
                        onClick={() => handleTabClick("All")}
                        className={`${activeTab === "All" && !isLoading ? "active" : ""} ${isLoading ? "shimmer" : ""}`}
                        disabled={isLoading}
                    >
                        {!isLoading && "All"}
                    </button>
                </div>
                {/* Dynamic category tabs or shimmer placeholders */}
                {isLoading ? (
                    Array(3).fill().map((_, index) => (
                        <div
                            key={index}
                            className="courseSearchTabs"
                            style={{ marginRight: "15px", marginBottom: "19px", marginLeft: "15px" }}
                        >
                            <button className="shimmer" disabled />
                        </div>
                    ))
                ) : (
                    categories.map((category) => (
                        <div
                            key={category.id}
                            className="courseSearchTabs"
                            style={{ marginRight: "15px", marginBottom: "19px", marginLeft: "15px" }}
                        >
                            <button
                                onClick={() => handleTabClick(category.name)}
                                className={activeTab === category.name ? "active" : ""}
                            >
                                {category.name || "Unnamed Category"}
                            </button>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}