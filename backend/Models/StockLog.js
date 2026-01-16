import mongoose from "mongoose";

const stockLogSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    change: {
      type: Number, // +10 or -2
      required: true,
    },
    reason: {
      type: String, // ORDER / CANCEL / ADMIN_UPDATE
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  }
);

const StockLog = mongoose.model("StockLog", stockLogSchema);
export default StockLog;
