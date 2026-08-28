import "./pageNotFound.css";
import { motion } from "framer-motion";
import logo from "./assets/MainLogo.png"; // Adjust the path as necessary

export default function PageNotFound() {
  return (
    <motion.div
      className="pageNotFound"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
          <motion.img
        src={logo}
        alt="Lost Astronaut"
        className="notFoundImage"
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1, y: [0, -10, 0] }}
        transition={{ 
          scale: { type: "spring", stiffness: 200, damping: 20, delay: 0.2 },
          opacity: { delay: 0.2, duration: 0.5 },
          y: { repeat: Infinity, duration: 2, ease: "easeInOut", delay: 0.7 }
        }}
      />
      <motion.h1
        className="notFoundTitle"
        initial={{ y: -50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 20, delay: 0.2 }}
      >
        404 - Oops, Page Not Found!
      </motion.h1>
      <motion.p
        className="notFoundMessage"
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.4, duration: 0.5 }}
      >
        Sorry, the page you're looking for seems to have wandered off.
      </motion.p>
      <motion.a
        href="/"
        className="homeButton"
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.6, duration: 0.5 }}
        whileHover={{ scale: 1.05 }}
      >
        Go back to Home
      </motion.a>
    </motion.div>
  );
}