import Product from "../Models/Product.js";
import StockLog from "../Models/StockLog.js";
import sendEmail from "../utils/sendEmail.js";

/* ================= CREATE PRODUCT (ADMIN) ================= */
export const createProduct = async (req, res) => {
  try {
    const { name, price, description, countInStock } = req.body;

    const stock = Number(countInStock);
    const threshold = Number(process.env.LOW_STOCK_THRESHOLD || 5);

    const product = new Product({
      name,
      price,
      description,
      countInStock: stock,
      isOutOfStock: stock <= 0,
      user: req.user._id,
    });

    const createdProduct = await product.save();

    // 🧾 STOCK LOG
    await StockLog.create({
      product: createdProduct._id,
      change: stock,
      reason: "ADMIN_UPDATE",
      performedBy: req.user._id,
      note: "Initial product stock",
    });

    // 📧 LOW STOCK ALERT
    if (stock > 0 && stock <= threshold) {
      await sendEmail({
        subject: "⚠️ Low Stock Alert",
        text: `Product "${createdProduct.name}" is low in stock.\nRemaining: ${stock}`,
      });
    }

    res.status(201).json(createdProduct);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Product creation failed" });
  }
};

/* ================= GET PRODUCTS (PAGINATION + FILTERS) ================= */
export const getProducts = async (req, res) => {
  try {
    const pageSize = Number(req.query.limit) || 10;
    const page = Number(req.query.page) || 1;

    const keyword = req.query.keyword
      ? { name: { $regex: req.query.keyword, $options: "i" } }
      : {};

    const minPrice = req.query.minPrice
      ? { $gte: Number(req.query.minPrice) }
      : {};
    const maxPrice = req.query.maxPrice
      ? { $lte: Number(req.query.maxPrice) }
      : {};

    const priceFilter =
      Object.keys(minPrice).length || Object.keys(maxPrice).length
        ? { price: { ...minPrice, ...maxPrice } }
        : {};

    const inStockOnly =
      req.query.inStock === "true"
        ? { countInStock: { $gt: 0 } }
        : {};

    let sortOption = { createdAt: -1 };
    if (req.query.sort === "priceAsc") sortOption = { price: 1 };
    if (req.query.sort === "priceDesc") sortOption = { price: -1 };
    if (req.query.sort === "stock") sortOption = { countInStock: 1 };

    const filter = {
      ...keyword,
      ...priceFilter,
      ...inStockOnly,
    };

    const totalProducts = await Product.countDocuments(filter);

    const products = await Product.find(filter)
      .sort(sortOption)
      .limit(pageSize)
      .skip(pageSize * (page - 1));

    res.json({
      products,
      page,
      pages: Math.ceil(totalProducts / pageSize),
      totalProducts,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to fetch products" });
  }
};

/* ================= GET SINGLE PRODUCT ================= */
export const getProductById = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    res.json(product);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to fetch product" });
  }
};

/* ================= UPDATE PRODUCT (ADMIN) ================= */
export const updateProduct = async (req, res) => {
  try {
    const { name, price, description, countInStock } = req.body;
    const threshold = Number(process.env.LOW_STOCK_THRESHOLD || 5);

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    const oldStock = product.countInStock;

    if (name !== undefined) product.name = name;
    if (price !== undefined) product.price = price;
    if (description !== undefined) product.description = description;

    if (countInStock !== undefined) {
      product.countInStock = Number(countInStock);
      product.isOutOfStock = product.countInStock <= 0;
    }

    const updatedProduct = await product.save();

    // 🧾 STOCK LOG (ONLY IF STOCK CHANGED)
    if (countInStock !== undefined && oldStock !== updatedProduct.countInStock) {
      await StockLog.create({
        product: updatedProduct._id,
        change: updatedProduct.countInStock - oldStock,
        reason: "ADMIN_UPDATE",
        performedBy: req.user._id,
        note: "Product update",
      });
    }

    // 📧 LOW STOCK ALERT
    if (oldStock > threshold && updatedProduct.countInStock <= threshold) {
      await sendEmail({
        subject: "⚠️ Low Stock Alert",
        text: `Product "${updatedProduct.name}" is low in stock.\nRemaining: ${updatedProduct.countInStock}`,
      });
    }

    res.json(updatedProduct);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Update failed" });
  }
};

/* ================= UPDATE PRODUCT STOCK ONLY (ADMIN) ================= */
export const updateProductStock = async (req, res) => {
  try {
    const { countInStock } = req.body;
    const threshold = Number(process.env.LOW_STOCK_THRESHOLD || 5);

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    const oldStock = product.countInStock;

    product.countInStock = Number(countInStock);
    product.isOutOfStock = product.countInStock <= 0;

    const updatedProduct = await product.save();

    // 🧾 STOCK LOG
    await StockLog.create({
      product: updatedProduct._id,
      change: updatedProduct.countInStock - oldStock,
      reason: "ADMIN_UPDATE",
      performedBy: req.user._id,
      note: "Stock-only update",
    });

    // 📧 LOW STOCK EMAIL
    if (oldStock > threshold && updatedProduct.countInStock <= threshold) {
      await sendEmail({
        subject: "⚠️ Low Stock Alert",
        text: `Product "${updatedProduct.name}" is low in stock.\nRemaining: ${updatedProduct.countInStock}`,
      });
    }

    res.json(updatedProduct);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Stock update failed" });
  }
};

/* ================= DELETE PRODUCT (ADMIN) ================= */
export const deleteProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    if (product.countInStock > 0) {
      return res.status(400).json({
        message: "Cannot delete product with active stock",
      });
    }

    await product.deleteOne();
    res.json({ message: "Product deleted successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Delete failed" });
  }
};

/* ================= LOW STOCK PRODUCTS (ADMIN) ================= */
export const getLowStockProducts = async (req, res) => {
  try {
    const threshold =
      Number(req.query.threshold) ||
      Number(process.env.LOW_STOCK_THRESHOLD || 5);

    const products = await Product.find({
      countInStock: { $lte: threshold },
    }).sort({ countInStock: 1 });

    res.json({
      threshold,
      count: products.length,
      products,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to fetch low stock products" });
  }
};


 
