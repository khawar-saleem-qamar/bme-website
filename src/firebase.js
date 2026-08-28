import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getAuth } from "firebase/auth";
import { getMessaging, getToken, isSupported } from "firebase/messaging";
import { getFunctions } from "firebase/functions";

const firebaseConfig = {};

const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const firestore = getFirestore(app);
const storage = getStorage(app);
const auth = getAuth(app);
const functions = getFunctions(app, "us-central1");

let cachedMessaging = null;
let messagingInitPromise = null;

const getMessagingIfSupported = async () => {
  if (cachedMessaging) return cachedMessaging;

  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return null;
  }

  if (
    !window.isSecureContext &&
    window.location.hostname !== "localhost" &&
    window.location.hostname !== "127.0.0.1"
  ) {
    return null;
  }

  if (!messagingInitPromise) {
    messagingInitPromise = isSupported()
      .then((supported) => {
        if (!supported) return null;
        cachedMessaging = getMessaging(app);
        return cachedMessaging;
      })
      .catch(() => null);
  }

  return messagingInitPromise;
};

export {
  app,
  analytics,
  firestore,
  storage,
  auth,
  getToken,
  functions,
  getMessagingIfSupported,
};