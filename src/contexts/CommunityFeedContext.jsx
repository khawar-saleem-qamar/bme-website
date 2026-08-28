import { createContext, useContext } from "react";

const CommunityFeedContext = createContext({
  refreshPosts: async () => {},
});

export function CommunityFeedProvider({ value, children }) {
  return (
    <CommunityFeedContext.Provider value={value}>
      {children}
    </CommunityFeedContext.Provider>
  );
}

export function useCommunityFeed() {
  return useContext(CommunityFeedContext);
}

export default CommunityFeedContext;
