// Testimonial.jsx
import React, { useState, useEffect } from "react";
import "./testimonial.css";
import ratings from "../../assets/ratings.svg";
import commas from "../../assets/commas.svg";
import Slider from "react-slick";
import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";
import { collection, onSnapshot } from "firebase/firestore";
import { firestore } from "../../firebase";

function CustomArrow({ className, style, onClick, direction }) {
  return (
    <button
      className={`custom-arrow custom-arrow-${direction} ${className || ""}`}
      style={style}
      onClick={onClick}
      aria-label={direction === "left" ? "Previous" : "Next"}
    >
      {direction === "left" ? "<" : ">"}
    </button>
  );
}

export default function Testimonial() {
  const [testimonials, setTestimonials] = useState([]);
  const [loading, setLoading] = useState(true);

  // Fetch testimonials from Firestore
  useEffect(() => {
    const unsub = onSnapshot(
      collection(firestore, "testimonials"),
      (snapshot) => {
        const fetched = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        setTestimonials(fetched);
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching testimonials:", error);
        setLoading(false);
      }
    );

    return () => unsub(); // Cleanup listener
  }, []);

  const settings = {
    dots: false,
    infinite: testimonials.length > 1,
    speed: 500,
    slidesToShow: 1,
    slidesToScroll: 1,
    autoplay: testimonials.length > 0,
    autoplaySpeed: 3000,
    arrows: true,
    prevArrow: <CustomArrow direction="left" />,
    nextArrow: <CustomArrow direction="right" />,
    responsive: [
      {
        breakpoint: 768,
        settings: {
          slidesToShow: 1,
        },
      },
    ],
  };

  if (loading) {
    return (
      <div className="testimonialMain">
        <div className="testimonial">
          <div className="testimonialHeading">
            <p>Loading testimonials...</p>
          </div>
        </div>
      </div>
    );
  }

  if (testimonials.length === 0) {
    return (
      <div className="testimonialMain">
        <div className="testimonial">
          <div className="testimonialHeading">
            <p>No testimonials available yet.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="testimonialMain">
      <div className="testimonial">
        <div className="testimonialHeading">
          <p>
            Don't take it from us, listen to what our students have to say{" "}
            <span>!</span>
          </p>
        </div>

        <div className="testimonialSlider1">
          <Slider {...settings}>
            {testimonials.map((testimonial) => (
              <div className="testimonialSlider" key={testimonial.id}>
                <div className="testimonialSliderCard">
                  <div className="testimonialCardInside">
                    <div className="testimonialCardImg">
                      <img
                        src={testimonial.imageUrl}
                        alt={testimonial.name}
                        onError={(e) => {
                          e.target.src = "/fallback-avatar.jpg"; // Optional fallback
                        }}
                      />
                    </div>
                    <div className="testimonialCardCont">
                      <div className="testimonialCardTop">
                        <div className="testimonialCardHeading">
                          <p>{testimonial.name}</p>
                          <p>{testimonial.profession}</p>
                        </div>
                        <div className="testimonialCardRating">
                          <img src={ratings} alt="Ratings" />
                          <p>{testimonial.rating}</p>
                        </div>
                      </div>
                      <div className="testimonialCardBottom">
                        <p>{testimonial.text}</p>
                      </div>
                    </div>
                  </div>
                  <img src={commas} alt="Quote" className="commasImage" />
                </div>
              </div>
            ))}
          </Slider>
        </div>
      </div>
    </div>
  );
}