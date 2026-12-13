import { Switch, Route, Router } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/lib/theme";
import ProfileWorkspacePage from "@/pages/ProfileWorkspacePage";
import PlaylistsPage from "@/pages/PlaylistsPage";
import NotFound from "@/pages/not-found";

function AppRouter() {
  return (
    <Switch>
      <Route path="/"><ProfileWorkspacePage /></Route>
      <Route path="/visualize"><PlaylistsPage stage="visualize" /></Route>
      <Route path="/visualize/:id"><PlaylistsPage stage="visualize" /></Route>
      <Route path="/organize"><PlaylistsPage /></Route>
      <Route path="/organize/:id"><PlaylistsPage /></Route>
      <Route path="/publish"><PlaylistsPage stage="publish" /></Route>
      <Route path="/publish/:id"><PlaylistsPage stage="publish" /></Route>
      <Route path="/playlists"><PlaylistsPage /></Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TooltipProvider>
          <Toaster />
          <Router hook={useHashLocation}>
            <AppRouter />
          </Router>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
