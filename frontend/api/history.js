export default function handler(req, res) {
  // In cloud serverless mode, history is persisted per-browser in localStorage.
  res.status(200).json([]);
}
