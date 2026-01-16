import StockLog from "../Models/StockLog.js";

export const getStockLogs = async (req, res) => {
  try {
    const logs = await StockLog.find()
      .populate("product", "name")
      .populate("user", "name email")
      .sort({ createdAt: -1 });

    res.json(logs);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch stock logs" });
  }
};
