import { useState } from 'react';
import { firestore, storage } from './firebase';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { doc, setDoc, getDoc } from 'firebase/firestore';

export default function ImaagesSend() {
  const [selectedImages, setSelectedImages] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Handle image selection
  const handleImageChange = (e) => {
    const files = Array.from(e.target.files);
    setSelectedImages(files);

    // Create preview URLs
    const previews = files.map((file) => URL.createObjectURL(file));
    setImagePreviews(previews);
  };

  // Clean up preview URLs to prevent memory leaks
  const cleanupPreviews = () => {
    imagePreviews.forEach((url) => URL.revokeObjectURL(url));
    setImagePreviews([]);
  };

  // Handle image upload and Firestore update
  const handleUpload = async () => {
    if (selectedImages.length === 0) {
      alert('Please select at least one image');
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    try {
      // Get existing document to find images to delete
      const docRef = doc(firestore, 'landinPageImages', 'mainDoc');
      const docSnap = await getDoc(docRef);
      const existingImages = docSnap.exists() ? docSnap.data().imageUrls || [] : [];

      // Delete existing images from storage
      for (const url of existingImages) {
        const imageRef = ref(storage, url);
        await deleteObject(imageRef).catch((error) => {
          console.error(`Failed to delete image ${url}:`, error);
        });
      }

      // Upload new images to Firebase Storage
      const uploadPromises = selectedImages.map(async (image, index) => {
        const imageRef = ref(storage, `landingPageImages/image_${Date.now()}_${index}.${image.name.split('.').pop()}`);
        await uploadBytes(imageRef, image);
        setUploadProgress((prev) => prev + (100 / selectedImages.length));
        return getDownloadURL(imageRef);
      });

      const imageUrls = await Promise.all(uploadPromises);

      // Update Firestore with new image URLs
      await setDoc(docRef, {
        imageUrls,
        updatedAt: new Date().toISOString()
      }, { merge: false });

      alert('Images uploaded successfully!');
      cleanupPreviews();
      setSelectedImages([]);
      setUploadProgress(0);
    } catch (error) {
      console.error('Error uploading images:', error);
      alert('Failed to upload images. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '20px' }}>
      <h1 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '20px' }}>
        Upload Landing Page Images
      </h1>

      {/* Image picker input */}
      <input
        type="file"
        accept="image/*"
        multiple
        onChange={handleImageChange}
        style={{
          marginBottom: '20px',
          padding: '10px',
          border: '1px solid #ccc',
          borderRadius: '4px',
          width: '100%',
          boxSizing: 'border-box'
        }}
        disabled={uploading}
      />

      {/* Image previews */}
      {imagePreviews.length > 0 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
            gap: '20px',
            marginBottom: '20px'
          }}
        >
          {imagePreviews.map((preview, index) => (
            <div key={index} style={{ position: 'relative' }}>
              <img
                src={preview}
                alt={`Preview ${index + 1}`}
                style={{
                  width: '100%',
                  height: '160px',
                  objectFit: 'cover',
                  borderRadius: '4px'
                }}
              />
            </div>
          ))}
        </div>
      )}

      {/* Progress bar */}
      {uploading && (
        <div style={{ marginBottom: '20px' }}>
          <div
            style={{
              width: '100%',
              height: '20px',
              backgroundColor: '#f0f0f0',
              borderRadius: '4px',
              overflow: 'hidden'
            }}
          >
            <div
              style={{
                width: `${uploadProgress}%`,
                height: '100%',
                backgroundColor: '#4caf50',
                transition: 'width 0.3s ease-in-out'
              }}
            />
          </div>
          <p style={{ textAlign: 'center', marginTop: '5px' }}>
            {Math.round(uploadProgress)}%
          </p>
        </div>
      )}

      {/* Upload button */}
      <button
        onClick={handleUpload}
        disabled={uploading || selectedImages.length === 0}
        style={{
          backgroundColor: uploading || selectedImages.length === 0 ? '#ccc' : '#007bff',
          color: 'white',
          padding: '10px 20px',
          border: 'none',
          borderRadius: '4px',
          cursor: uploading || selectedImages.length === 0 ? 'not-allowed' : 'pointer',
          fontSize: '16px',
          transition: 'background-color 0.3s'
        }}
        onMouseOver={(e) => {
          if (!uploading && selectedImages.length > 0) {
            e.target.style.backgroundColor = '#0056b3';
          }
        }}
        onMouseOut={(e) => {
          if (!uploading && selectedImages.length > 0) {
            e.target.style.backgroundColor = '#007bff';
          }
        }}
      >
        {uploading ? 'Uploading...' : 'Save Images'}
      </button>
    </div>
  );
}