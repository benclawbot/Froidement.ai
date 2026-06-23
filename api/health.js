module.exports = async function handler(req, res) {
  res.status(200).json({
    ok: true,
    model: process.env.MINIMAX_MODEL || "MiniMax-M2.5",
    keyPresent: Boolean(process.env.MINIMAX_API_KEY || process.env.VITE_MINIMAX_API_KEY)
  });
};
