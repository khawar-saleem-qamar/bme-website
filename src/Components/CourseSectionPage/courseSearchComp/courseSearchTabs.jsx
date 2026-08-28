import React, { useState, useEffect } from "react";
import { collection, getDocs } from "firebase/firestore";
import { firestore } from "../../../firebase";
import "./courseSearchTabs.css";

export default function CourseSearchTabs({ onTabChange }) {
    const [activeTab, setActiveTab] = useState("all");
    const [categories, setCategories] = useState([]);
    const [isYearDropdownOpen, setIsYearDropdownOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(true);

    // Define the desired category order
    const categoryOrder = [
        "Biomedical Foundations",
        "Engineering Sciences & Systems",
        "Translational & Clinical Technologies",
        "Applied Innovation",
        "Human-Centric Specializations",
        "Future Frontiers"
    ];

    useEffect(() => {
        const fetchCategories = async () => {
            setIsLoading(true);
            try {
                const querySnapshot = await getDocs(collection(firestore, "categories"));
                const categoryList = querySnapshot.docs.map(doc => ({
                    id: doc.id,
                    name: doc.data().category,
                    description: doc.data().categoryDescription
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

    const handleTabClick = (tabId, description = "") => {
        setActiveTab(tabId);
        onTabChange(tabId, description);
        setIsYearDropdownOpen(false);
    };

    return (
        <div className="courseSearchMain">
            <div className="courseSearch">
                <div className="courseSearchTabsMain">
                    {/* All Tab */}
                    <div className="courseSearchTabs">
                        <button
                            onClick={() => handleTabClick("all", "")}
                            className={`${activeTab === "all" && !isLoading ? "active" : ""} ${isLoading ? "shimmer" : ""}`}
                            disabled={isLoading}
                        >
                            {!isLoading && "All"}
                        </button>
                    </div>
                    {/* Years Tab */}
                    <div className="courseSearchTabs year-tab">
                        <button
                            onClick={() => setIsYearDropdownOpen(!isYearDropdownOpen)}
                            className={`${activeTab.startsWith("year-") && !isLoading ? "active" : ""} ${isLoading ? "shimmer" : ""}`}
                            disabled={isLoading}
                        >
                            {!isLoading && "By Year"}
                        </button>
                        {isYearDropdownOpen && !isLoading && (
                            <div className="year-dropdown">
                                {["1st Year", "2nd Year", "3rd Year", "4th Year"].map((year, index) => (
                                    <button
                                        key={index}
                                        onClick={() => handleTabClick(`year-${index + 1}`, "")}
                                        className={activeTab === `year-${index + 1}` ? "active" : ""}
                                    >
                                        {year}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                    {/* Categories or Shimmer Placeholders */}
                    {isLoading ? (
                        Array(6).fill().map((_, index) => (
                            <div key={index} className="courseSearchTabs">
                                <button className="shimmer" disabled />
                            </div>
                        ))
                    ) : (
                        categories.map((category) => (
                            <div key={category.id} className="courseSearchTabs">
                                <button
                                    onClick={() => handleTabClick(category.name, category.description)}
                                    className={activeTab === category.name ? "active" : ""}
                                >
                                    {category.name || "Unnamed Category"}
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}