// src/routes/AppRoutes.jsx
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import Home from "../Pages/Home/home";
import CourseSectionMain from "../Pages/CourseSection/courseSection";
import DeviceLibrarySectionMain from "../Pages/deviceLibrary/deviceLibrarySection";
import DeviceIntroductionSectionMain from "../Pages/deviceLibrary/deviceIntroductionSection";
import DeviceDetailsSectionMain from "../Pages/deviceLibrary/deviceLibraryDetailSection";
import CourseIntroPageMain from "../Pages/CourseSection/courseIntroPage";
import CourseDetailPageMain from "../Pages/CourseSection/courseDetailsPage";
import CourseIntroDetailMain from "../Pages/CourseSection/courseIntroDetail";
import QuizGalleryMain from "../Pages/quizGallery/quizGalleryMain";
import QuizGalleryChaptersMain from "../Pages/quizGallery/quizGalleryChaptersMain";
import MCQSMainQuizGallery from "../Pages/quizGallery/MCQSMain";
import QuizGalleryFillInTheBlanksMain from "../Pages/quizGallery/quizGalleryFillInTheBlanks";
import QuizGalleryPersonalStudyMain from "../Pages/quizGallery/quizGalleryPersonalStudy";
import UserDashboardMain from "../userDashbord/userDashboardMain/userDashboardMain";
import SignUpMain from "../authScreens/signUp/signUp";
import CommunitySection from "../Pages/Community/CommunitySection";
import FAQSection from "../Pages/SupportHelp/FAQSection";
import FriendProfile from "../Pages/Profiles/FriendProfile";
import EditProfile from "../Pages/Profiles/EditProfile";
import Chat from "../Pages/Chat/Chat";
import LoginMain from "../authScreens/login/login";
import BasicDetailPage from "../Pages/CourseSection/basicDetailPage";
import PostPage from "../Pages/Community/PostPage";
import TrendingNow from "../userDashbord/userDashboard/TrendingNow";
import SingleTrending from "../userDashbord/userDashboard/SingleTrending";
import SuccessPage from "../userDashbord/successPage/successPage";
import CheckoutCancel from "../Pages/CheckoutCancel/CheckoutCancel";
import PageNotFound from "../pageNotFound";
import ContactUsForm from "../Pages/ContactUsForm/contactUsForm";
import RankPerks from "../EProgress/RankPerks";
import StreakHistory from "../EProgress/StreakHistory";
import StreakGiftHistory from "../Components/StreakGiftHistory/StreakGiftHistory";
import TestStreakGift from "../Pages/TestStreakGift/TestStreakGift";
import AcheivedTier from "../EProgress/AcheivedTier";
import BMearnedPoints from "../EProgress/BMearnedPoints";
import GlobalUI from "../Components/GlobalUI";
import ChooseAuth from "../B2B/ChooseAuth/ChooseAuth";
import BMexperience from "../B2B/BMEexperience/BMexperience";
import StackReady from "../B2B/StackReady/stack";
import BMEpreview from "../B2B/BMEpreview/BMEpreview";
import BMECycles from "../B2B/BMECycles/BMECycles";
import EssentiaArch from "../B2B/EssentiaArch/EssentiaArch";
import LearnStackSystem from "../B2B/LearnStackSystem/LearnStackSystem";
import BMEInstituteLicense from "../B2B/BMEInstituteLicense/BMEInstituteLicense";
import InstituteType from "../B2B/instituteType/instituteType";
import B2BGallery from "../B2B/B2BGallery/B2BGallery";
import MyStackInterface from "../B2B/MyStack/MyStack";
import BMEInstituteRequest from "../B2B/BMEInstituteRequest/BMEInstituteRequest";
import MonthlyOption from "../B2B/MonthlyOption/MonthlyOption";
import StackInterface from "../B2B/StackInterface/StackInterface";
import MySubscription from "../B2B/MySubscription/mysubscription";
import StackDuration from "../B2B/StackDuration/StackDuration";
import BmessentialsSeries from "../B2B/BmessetialsSeries/BmessentialsSeries";
import BmessenceSeries from "../B2B/BmessetialsSeries/BmessenceSeries";
import NewDashbaoard from "../B2B/dashboards/newDasboard";
import PaymentCards from "../B2B/paymentCards/paymentCards";
import AddStacks from "../B2B/addStacks/addStacks";
import AboutUsForm from "../Pages/ContactUsForm/AboutUsForm";
import PrivacyPolicyPublicPage from "../Pages/ContactUsForm/PrivacyPolicyPublicPage";
import StackExpirationGuard from "../Components/StackExpirationGuard";
import FreeTrialUpsellController from "../Components/FreeTrialUpsellController/FreeTrialUpsellController";
import InstitutionalAccessGuard from "../Components/InstitutionalAccessGuard";
import ScrollToTop from "../Components/ScrollToTop/ScrollToTop";
import LockedItemUpsellController from "../Components/LockedItemUpsell/LockedItemUpsellController";
import StackOnboardingLockGuard from "../Components/StackOnboardingLockGuard/StackOnboardingLockGuard";
import NewHome from "../Pages/NewHome/NewHome";
import NewFaqsPage from "../Pages/NewFaqsPage/NewFaqsPage";
import TastingMenu from "../Pages/TastingMenu/TastingMenu";
import TasteSessionController from "../Components/TasteSessionController/TasteSessionController";
import TasteRouteGuard from "../Components/TasteRouteGuard/TasteRouteGuard";
import GlobalChatbotWidget from "../Components/GlobalChatbotWidget/GlobalChatbotWidget";
import TutorAuth from "../Tutor/tutorAuth/tutorAuth";
import BMESpecialist from "../Tutor/BMESpecialists/BMESpecialist";
import MyTutoringHub from "../userDashbord/myTutoringHub/myTutoringHub";
import BuildMySession from "../Tutor/buildMySession/buildMySession";
import EnrollmentSummary from "../Tutor/enrollmentSummary/enrollmentSummary";
import YouIn from "../Tutor/youIn/youIn";
import TutorHub from "../Tutor/tutorHub/tutorHub";
import BoardRoom from "../Tutor/boardRoomDashboard/boardRoom";
import LiveLectureRecordingPage from "../Tutor/boardRoomDashboard/sections/LiveLectureRecordingLayout";
import TutorDashboard from "../Tutor/tutorDashboard/tutorDashboard";
import SpecialistInfo from "../Tutor/tutorPages/specialistInfo/specialistInfo";
import SpecialistForm from "../Tutor/tutorPages/specialistForm/specialistForm";
import SpecialistAbout from "../Tutor/tutorPages/SpecialistAboutSections/specialistAbout";
import SpecialistAboutSection3Outside from "../Tutor/tutorPages/SpecialistAboutSections/specialistAboutSectionPages/specialistAboutSection3Outside";
import SpecialistSubjectForm from "../Tutor/tutorPages/SpecialistAboutSections/specialistAboutSectionPages/specialistSubjectForm";
import TutorTutoringChoices from "../Tutor/tutorPages/SpecialistAboutSections/specialistAboutSectionPages/TutorTutoringChoices";
import TutorApplicationReceived from "../Tutor/tutorPages/tutorApplicationReceived/tutorApplicationReceived";
import TutorGallery from "../Tutor/TutorGallery/TutorGallery";
import StackLiveTutoring from "../Tutor/stackLiveTutoring/stackLiveTutoring";
import { useVisitorTracking } from "../hooks/useVisitorTracking";
import AccountDeletedScreen from "../Components/AccountDeletedScreen";
import {
  isAccountDeletedGateActive,
  requiresUsersCollectionDoc,
} from "../utils/accountDeletedGate";

function AppRoutesInner({ xp }) {
  const location = useLocation();
  const isRecordingTemplate =
    location.pathname === "/live-lecture-recording";

  useVisitorTracking();

  // Belt-and-suspenders: never render app routes if deleted-account gate is sticky
  try {
    const uid = localStorage.getItem("uid") || localStorage.getItem("userId");
    if (
      uid &&
      requiresUsersCollectionDoc() &&
      isAccountDeletedGateActive(uid)
    ) {
      return <AccountDeletedScreen />;
    }
  } catch {
    /* ignore */
  }

  return (
    <>
      <ScrollToTop />
      <StackExpirationGuard />
      <StackOnboardingLockGuard />
      <InstitutionalAccessGuard />
      <TasteRouteGuard />
      <TasteSessionController />
      <FreeTrialUpsellController />
      <LockedItemUpsellController />
      <Routes>
        <Route path="/" element={<NewHome />} />
        <Route path="/new" element={<NewHome />} />
        <Route path="/faqs-page" element={<NewFaqsPage />} />
        <Route path="/taste" element={<TastingMenu />} />
        <Route path="/tasting-menu" element={<TastingMenu />} />
        <Route path="/signup" element={<SignUpMain />} />
        <Route path="/signup/:value/:id" element={<SignUpMain />} />
        <Route path="/login" element={<LoginMain />} />
        <Route path="/login/:value/:id" element={<LoginMain />} />
        <Route
          path="/userDashboard/subscription"
          element={<UserDashboardMain />}
        />
        <Route path="/courses" element={<CourseSectionMain />} />
        <Route path="/basic-course" element={<BasicDetailPage />} />
        <Route path="/device-library" element={<DeviceLibrarySectionMain />} />
        <Route
          path="/device-introduction/:deviceId"
          element={<DeviceIntroductionSectionMain />}
        />
        <Route
          path="/device-introduction/:deviceId/search"
          element={<DeviceIntroductionSectionMain />}
        />
        <Route
          path="/course-intro/:courseId/:title"
          element={<CourseIntroPageMain />}
        />
        <Route
          path="/course-intro/:courseId/:title/:basicCourse"
          element={<CourseIntroPageMain />}
        />
        <Route
          path="/course-details/:design/:courseId/:chapterId/:lessonId"
          element={<CourseDetailPageMain />}
        />
        <Route
          path="/course-details/:design/:courseId/:chapterId/:lessonId/:basicCourse"
          element={<CourseDetailPageMain />}
        />
        <Route
          path="/course-details/:design/:courseId/:chapterId/:lessonId/search"
          element={<CourseDetailPageMain />}
        />
        <Route
          path="/device-details/:design/:deviceId/:deviceTopic/:device"
          element={<CourseDetailPageMain />}
        />
        <Route
          path="/course-introduction/:courseId"
          element={<CourseIntroDetailMain />}
        />
        <Route
          path="/course-introduction/:courseId/:courseName"
          element={<CourseIntroDetailMain />}
        />
        <Route
          path="/course-introduction/:courseId/:basicCourse"
          element={<CourseIntroDetailMain />}
        />
        <Route path="/quiz-gallery" element={<QuizGalleryMain />} />
        <Route
          path="/quiz/:courseId/:courseName"
          element={<QuizGalleryChaptersMain />}
        />
        <Route
          path="/quiz/:courseId/:courseName/:device"
          element={<QuizGalleryChaptersMain />}
        />
        <Route
          path="/quiz-MCQS/:courseId/:chapterId/:quizId/:courseName"
          element={<MCQSMainQuizGallery />}
        />
        <Route
          path="/quiz-MCQS/:courseId/:chapterId/:quizId/:courseName/:device"
          element={<MCQSMainQuizGallery />}
        />
        <Route
          path="/quiz-MCQS/:courseId/:retake"
          element={<MCQSMainQuizGallery />}
        />
        <Route path="/quiz-MCQS/:allQuiz" element={<MCQSMainQuizGallery />} />
        <Route
          path="/quiz-Fill-in-the-blanks/:courseId/:chapterId/:quizId/:courseName"
          element={<QuizGalleryFillInTheBlanksMain />}
        />
        <Route
          path="/quiz-Fill-in-the-blanks/:courseId/:chapterId/:quizId/:courseName/:device"
          element={<QuizGalleryFillInTheBlanksMain />}
        />
        <Route
          path="/quiz-personal-study-questions/:courseId/:chapterId/:quizId/:courseName"
          element={<QuizGalleryPersonalStudyMain />}
        />
        <Route path="/userDashboard" element={<UserDashboardMain />} />
        <Route
          path="/userDashboard/privacy-policy/user"
          element={<PrivacyPolicyPublicPage />}
        />
        <Route path="/userDashboard/:name" element={<UserDashboardMain />} />
        <Route
          path="/userDashboard/my-subscription/:name/:userid"
          element={<UserDashboardMain />}
        />
        <Route path="/login/:userid" element={<LoginMain />} />
        <Route path="/community" element={<CommunitySection />} />
        <Route path="/faq" element={<FAQSection />} />
        <Route path="/friend-profile/:id" element={<FriendProfile />} />
        <Route path="/edit-profile" element={<EditProfile />} />
        <Route path="/chat" element={<Chat />} />
        <Route path="/chat/:conversationId" element={<Chat />} />
        <Route path="/success" element={<SuccessPage />} />
        <Route path="/cancel" element={<CheckoutCancel />} />
        <Route path="/ContactUs/:user" element={<ContactUsForm />} />
        <Route path="/about-us-page" element={<AboutUsForm />} />
        <Route
          path="/post/:postId/:loggedId/:receiverId"
          element={<PostPage />}
        />
        <Route
          path="/trending-news-details/:collection/:trendingId"
          element={<SingleTrending />}
        />
        <Route path="/trending-news" element={<TrendingNow />} />
        <Route path="/rank-perks" element={<RankPerks />} />
        <Route path="/streak-history" element={<StreakHistory />} />
        <Route path="/streak-gift-history" element={<StreakGiftHistory />} />
        {/* TEST ROUTE - Remove after testing */}
        <Route path="/test-streak-gift" element={<TestStreakGift />} />
        <Route path="/achieved-tier" element={<AcheivedTier />} />
        <Route path="/earned-essentia-points" element={<BMearnedPoints />} />
        <Route path="/auth" element={<ChooseAuth />} />
        <Route path="/bme-experience" element={<BMexperience />} />
        <Route path="/bme-preview" element={<BMEpreview />} />
        <Route path="/bme-cycles" element={<BMECycles />} />
        <Route path="/bme-architect" element={<EssentiaArch />} />
        <Route path="/learn-stack-system" element={<LearnStackSystem />} />
        <Route
          path="/learn-institutional-license"
          element={<BMEInstituteLicense />}
        />
        <Route path="/b2b-gallery" element={<B2BGallery />} />
        <Route path="/stack/:tier" element={<StackReady />} />
        <Route path="/mystack/:cycle" element={<MyStackInterface />} />
        <Route path="/institute/:step" element={<InstituteType />} />
        <Route
          path="/bme-institute-request"
          element={<BMEInstituteRequest />}
        />
        <Route path="/bme-monthly-start" element={<MonthlyOption />} />
        <Route path="/bme-stack-interface" element={<StackInterface />} />
        <Route path="/my-sub" element={<MySubscription />} />
        <Route path="/choose-stack-duration" element={<StackDuration />} />
        <Route path="/bmessentials-series" element={<BmessentialsSeries />} />
        <Route path="/bmessence-series" element={<BmessenceSeries />} />
        <Route path="/dashboard/:license/:name" element={<NewDashbaoard />} />
        <Route path="/dashboard/:license" element={<NewDashbaoard />} />
        <Route path="/dashboard/:license/Hasan-special-link" element={<NewDashbaoard />} />
        <Route path="/payment/:plan" element={<PaymentCards />} />
        <Route path="/addstack" element={<AddStacks />} />
        <Route path="/tutor-gallery" element={<TutorGallery />} />
        <Route path="/tutorAuth" element={<TutorAuth />} />
        <Route path="/stack-live-tutoring" element={<StackLiveTutoring />} />
        <Route path="/specialist-info" element={<SpecialistInfo />} />
        <Route path="/specialist-form" element={<SpecialistForm />} />
        <Route path="/specialist-about" element={<SpecialistAbout />} />
        <Route path="/specialist-outside-subjects" element={<SpecialistAboutSection3Outside />} />
        <Route path="/specialist-subject-form" element={<SpecialistSubjectForm />} />
        <Route path="/tutor-tutoring-choices" element={<TutorTutoringChoices />} />
        <Route path="/tutor-application-received" element={<TutorApplicationReceived />} />
        <Route path="/specialists" element={<BMESpecialist />} />
        <Route path="/tutors-coming-soon" element={<Navigate to="/specialists" replace />} />
        <Route path="/build-my-session" element={<BuildMySession />} />
        <Route path="/enrollmentSummary" element={<EnrollmentSummary />} />
        <Route path="/youIn" element={<YouIn />} />
        <Route path="/tutorHub" element={<TutorHub />} />
        <Route path="/my-tutoring-hub" element={<MyTutoringHub />} />
        <Route path="/tutor-dashboard" element={<TutorDashboard />} />
        <Route path="/board-room/tutor" element={<BoardRoom />} />
        <Route path="/board-room" element={<BoardRoom />} />
        <Route
          path="/live-lecture-recording"
          element={<LiveLectureRecordingPage />}
        />
        <Route path="*" element={<PageNotFound />} />
      </Routes>
      {!isRecordingTemplate && <GlobalChatbotWidget />}
      {!isRecordingTemplate && <GlobalUI xp={xp} />}
    </>
  );
}

export default function AppRoutes({ xp }) {
  return (
    <BrowserRouter>
      <AppRoutesInner xp={xp} />
    </BrowserRouter>
  );
}
