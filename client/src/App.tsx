import { useEffect, useState } from "react";

function App() {
  const [health, setHealth] = useState<unknown>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then(setHealth)
      .catch(console.error);
  }, []);

  return (
    <>
      <h1>EDMO Campaign Planner</h1>
      <pre>{JSON.stringify(health, null, 2)}</pre>
    </>
  );
}

export default App;