import Product from "../Models/Product.js";
import Order from "../Models/Order.js";

/* ================= ADMIN DASHBOARD SUMMARY ================= */
export const getDashboardStats = async (req, res) => {
  try {
    /* ================= PRODUCTS ================= */
    const totalProducts = await Product.countDocuments();

    const outOfStockProducts = await Product.countDocuments({
      countInStock: { $lte: 0 },
    });

    const lowStockThreshold = Number(process.env.LOW_STOCK_THRESHOLD || 5);

    const lowStockProducts = await Product.countDocuments({
      countInStock: { $gt: 0, $lte: lowStockThreshold },
    });

    const totalStockAgg = await Product.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: "$countInStock" },
        },
      },
    ]);

    const totalStock = totalStockAgg[0]?.total || 0;

    /* ================= ORDERS ================= */
    const totalOrders = await Order.countDocuments();

    const revenueAgg = await Order.aggregate([
      { $match: { isPaid: true } },
      {
        $group: {
          _id: null,
          revenue: { $sum: "$totalPrice" },
        },
      },
    ]);

    const totalRevenue = revenueAgg[0]?.revenue || 0;

    /* ================= MONTHLY SALES (CHART) ================= */
    const monthlySales = await Order.aggregate([
      { $match: { isPaid: true } },
      {
        $group: {
          _id: {
            year: { $year: "$paidAt" },
            month: { $month: "$paidAt" },
          },
          revenue: { $sum: "$totalPrice" },
          orders: { $sum: 1 },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]);

    /* ================= TOP SELLING PRODUCTS ================= */
    const topProducts = await Order.aggregate([
      { $unwind: "$orderItems" },
      {
        $group: {
          _id: "$orderItems.product",
          soldQty: { $sum: "$orderItems.qty" },
        },
      },
      { $sort: { soldQty: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: "products",
          localField: "_id",
          foreignField: "_id",
          as: "product",
        },
      },
      { $unwind: "$product" },
      {
        $project: {
          name: "$product.name",
          soldQty: 1,
        },
      },
    ]);

    /* ================= RECENT ORDERS ================= */
    const recentOrders = await Order.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .select("totalPrice isPaid createdAt");

    res.json({
      products: {
        total: totalProducts,
        outOfStock: outOfStockProducts,
        lowStock: lowStockProducts,
        totalStock,
      },
      orders: {
        totalOrders,
        totalRevenue,
      },
      analytics: {
        monthlySales,
        topProducts,
        recentOrders,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Dashboard data failed" });
  }
};

