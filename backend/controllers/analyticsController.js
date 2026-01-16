import Order from "../Models/Order.js";
import Product from "../Models/Product.js";
import User from "../Models/User.js";

/* ================= ADMIN DASHBOARD ANALYTICS ================= */
export const getAdminAnalytics = async (req, res) => {
  try {
    // 📦 Orders
    const totalOrders = await Order.countDocuments();

    // 💰 Revenue
    const orders = await Order.find({ isPaid: true });
    const totalRevenue = orders.reduce(
      (sum, order) => sum + order.totalPrice,
      0
    );

    // 👤 Users
    const totalUsers = await User.countDocuments();

    // 🛒 Products
    const totalProducts = await Product.countDocuments();

    // ⚠️ Low stock
    const lowStockCount = await Product.countDocuments({
      countInStock: { $lte: 5 },
    });

    // 🔥 Top selling products
    const topProducts = await Order.aggregate([
      { $unwind: "$orderItems" },
      {
        $group: {
          _id: "$orderItems.product",
          totalSold: { $sum: "$orderItems.qty" },
        },
      },
      { $sort: { totalSold: -1 } },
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
          _id: 0,
          productId: "$product._id",
          name: "$product.name",
          totalSold: 1,
          price: "$product.price",
        },
      },
    ]);

    res.json({
      totalOrders,
      totalRevenue,
      totalUsers,
      totalProducts,
      lowStockCount,
      topProducts,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Analytics fetch failed" });
  }
};
