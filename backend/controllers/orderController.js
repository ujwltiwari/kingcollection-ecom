import mongoose from "mongoose";
import Order from "../Models/Order.js";
import Product from "../Models/Product.js";
import StockLog from "../Models/StockLog.js";
import sendEmail from "../utils/sendEmail.js";

/* ================= CREATE ORDER (TRANSACTION + STOCK SAFE) ================= */
export const createOrder = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { orderItems, shippingAddress, paymentMethod, totalPrice } = req.body;
    const threshold = Number(process.env.LOW_STOCK_THRESHOLD || 5);

    if (!orderItems || orderItems.length === 0) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ message: "No order items" });
    }

    // 🔽 REDUCE STOCK + LOG
    for (const item of orderItems) {
      const product = await Product.findById(item.product).session(session);

      if (!product) {
        await session.abortTransaction();
        session.endSession();
        return res.status(404).json({ message: "Product not found" });
      }

      if (product.countInStock < item.qty) {
        await session.abortTransaction();
        session.endSession();
        return res
          .status(400)
          .json({ message: `Not enough stock for ${product.name}` });
      }

      const oldStock = product.countInStock;

      product.countInStock -= item.qty;
      product.isOutOfStock = product.countInStock <= 0;

      await product.save({ session });

      // 🧾 STOCK LOG (DECREASE)
      await StockLog.create(
        [
          {
            product: product._id,
            change: -item.qty,
            reason: "ORDER_PLACED",
            performedBy: req.user._id,
          },
        ],
        { session }
      );

      // 📧 LOW STOCK EMAIL (cross threshold only)
      if (oldStock > threshold && product.countInStock <= threshold) {
        await sendEmail({
          subject: "⚠️ Low Stock Alert",
          text: `Product "${product.name}" is low in stock.\nRemaining: ${product.countInStock}`,
        });
      }
    }

    const order = new Order({
      user: req.user._id,
      orderItems,
      shippingAddress,
      paymentMethod,
      totalPrice,
    });

    const createdOrder = await order.save({ session });

    await session.commitTransaction();
    session.endSession();

    res.status(201).json(createdOrder);
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    console.error(error);
    res.status(500).json({ message: "Order creation failed" });
  }
};

/* ================= GET MY ORDERS ================= */
export const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id }).populate(
      "orderItems.product",
      "name price"
    );
    res.json(orders);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to fetch orders" });
  }
};

/* ================= GET ALL ORDERS (ADMIN) ================= */
export const getAllOrders = async (req, res) => {
  try {
    const orders = await Order.find().populate("user", "name email");
    res.json(orders);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to fetch orders" });
  }
};

/* ================= GET ORDER BY ID ================= */
export const getOrderById = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).populate(
      "user",
      "name email"
    );

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    res.json(order);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to fetch order" });
  }
};

/* ================= MARK ORDER DELIVERED (ADMIN) ================= */
export const markOrderDelivered = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    order.isDelivered = true;
    order.deliveredAt = Date.now();
    order.isPaid = true;
    order.paidAt = Date.now();

    const updatedOrder = await order.save();
    res.json(updatedOrder);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Update failed" });
  }
};

/* ================= CANCEL ORDER & RESTORE STOCK ================= */
export const cancelOrder = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const order = await Order.findById(req.params.id).session(session);

    if (!order) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ message: "Order not found" });
    }

    if (order.isDelivered) {
      await session.abortTransaction();
      session.endSession();
      return res
        .status(400)
        .json({ message: "Delivered order cannot be cancelled" });
    }

    // 🔼 RESTORE STOCK + LOG
    for (const item of order.orderItems) {
      const product = await Product.findById(item.product).session(session);

      if (product) {
        product.countInStock += item.qty;
        product.isOutOfStock = product.countInStock <= 0;

        await product.save({ session });

        // 🧾 STOCK LOG (RESTORE)
        await StockLog.create(
          [
            {
              product: product._id,
              change: item.qty,
              reason: "ORDER_CANCELLED",
              performedBy: req.user._id,
            },
          ],
          { session }
        );
      }
    }

    await order.deleteOne({ session });

    await session.commitTransaction();
    session.endSession();

    res.json({ message: "Order cancelled & stock restored" });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    console.error(error);
    res.status(500).json({ message: "Cancel order failed" });
  }
};
