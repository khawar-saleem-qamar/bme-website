import { useEffect, useState } from "react";
import {
  collection,
  query,
  where,
  getDocs,
  onSnapshot,
} from "firebase/firestore";
import { firestore } from "../../firebase";
import "./resourcesDashboard.css";
import ImageDialog from "../../customComponents/imageDilog/imageDilog";

export default function ResourcesDashboard({ institutionalApproved } = {}) {
  const [resources, setResources] = useState([]);
  const [selectedImage, setSelectedImage] = useState(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const userId = localStorage.getItem("uid");
  const [description, setDescription] = useState("");
  const isLocked = institutionalApproved === false;

  // Fetch user resources from Firestore
  useEffect(() => {
    if (!userId) {
      console.error("No user ID found in localStorage");
      return;
    }

    const q = query(
      collection(firestore, "userResources"),
      where("userId", "==", userId),
      where("imageShow", "==", true)
    );

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const fetchedResources = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        setResources(fetchedResources);
      },
      (error) => {
        console.error("Error fetching resources in real-time:", error);
      }
    );

    // Cleanup listener on unmount
    return () => unsubscribe();
  }, [userId]);

  // Handle image click to open dialog
  const handleImageClick = (imageSrc, description) => {
    if (isLocked) return;
    setSelectedImage(imageSrc);
    setDescription(description);
    setIsDialogOpen(true);
  };

  // Close dialog
  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setSelectedImage(null);
  };

  return (
    <>
      {isDialogOpen && (
        <ImageDialog
          open={isDialogOpen}
          imageSrc={selectedImage}
          description={description}
          onClose={handleCloseDialog}
        />
      )}
      <div className={`resourcesDashboard ${isLocked ? "resourcesDashboardLocked" : ""}`}>
        {resources.length > 0 ? (
          resources.map((resource) => (
            <img
              key={resource.id}
              src={resource.image}
              alt="Resource"
              onClick={() => handleImageClick(resource.image, resource.textContent)}
              style={{ cursor: isLocked ? "not-allowed" : "pointer" }}
            />
          ))
        ) : (
          <p
            className="low-heading"
            style={{
              textAlign: "center",
              display: "flex",
              alignSelf: "center",
              width: "100%",
              justifyContent: "center",
            }}
          >
            No Images found.
          </p>
        )}
      </div>
    </>
  );
}
