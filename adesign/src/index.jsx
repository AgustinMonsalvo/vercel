(function(){
const { useState } = React;
const HomeScreen = window.HomeScreen;
const { App, ErrorBoundary } = window.LogicaBloques;

function Root(){
  const [screen, setScreen] = useState("home");
  if (screen === "home") {
    return <HomeScreen onEnterGame={() => setScreen("game")} />;
  }
  return <App onBackHome={() => setScreen("home")} />;
}

const mount = () => {
  const rootEl = document.getElementById("root");
  if (!rootEl) return;
  ReactDOM.createRoot(rootEl).render(
    <ErrorBoundary><Root /></ErrorBoundary>
  );
};
if (document.readyState === "loading") {
  window.addEventListener("DOMContentLoaded", mount);
} else {
  mount();
}
})();
