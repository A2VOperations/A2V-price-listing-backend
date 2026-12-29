import SubmittedQuote from "../models/SubmittedQuote.js";

/**
 * Generate a unique readable quote reference: SQ-YYYY-0001
 */
async function generateQuoteRef() {
  const year = new Date().getFullYear();
  const prefix = `SQ-${year}-`;
  const last = await SubmittedQuote.findOne({
    quoteRef: new RegExp(`^${prefix}`),
  })
    .sort({ createdAt: -1 })
    .select("quoteRef")
    .lean();

  let nextNum = 1;
  if (last?.quoteRef) {
    const parts = last.quoteRef.split("-");
    const parsed = parseInt(parts[parts.length - 1], 10);
    if (!Number.isNaN(parsed)) {
      nextNum = parsed + 1;
    }
  }
  return `${prefix}${String(nextNum).padStart(4, "0")}`;
}

// POST /api/submitted-quotes
// Salesperson (or any logged-in user) sends their Quote Builder cart to Manager/Admin
export async function createSubmittedQuote(req, res) {
  try {
    const user = req.user;
    const { customer = {}, items = [], subtotalAmount, gstAmount, totalAmount } =
      req.body || {};

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Cannot send an empty quote. Please add at least one product.",
      });
    }

    const quoteRef = await generateQuoteRef();

    const computedSubtotal =
      typeof subtotalAmount === "number"
        ? subtotalAmount
        : items.reduce(
            (sum, it) => sum + (Number(it?.calculation?.subtotal) || 0),
            0
          );
    const computedGst =
      typeof gstAmount === "number"
        ? gstAmount
        : items.reduce(
            (sum, it) => sum + (Number(it?.calculation?.gstAmount) || 0),
            0
          );
    const computedTotal =
      typeof totalAmount === "number"
        ? totalAmount
        : items.reduce(
            (sum, it) => sum + (Number(it?.calculation?.totalAmount) || 0),
            0
          );

    const doc = await SubmittedQuote.create({
      quoteRef,
      salespersonId: String(user.userId || user.id || user.username || "unknown"),
      salespersonName: user.name || user.username || "Salesperson",
      salespersonUsername: user.username || "",
      customer: {
        clientName: String(customer.clientName || "").trim(),
        companyName: String(customer.companyName || "").trim(),
        phone: String(customer.phone || "").trim(),
        email: String(customer.email || "").trim(),
        notes: String(customer.notes || "").trim(),
      },
      items,
      itemCount: items.length,
      subtotalAmount: computedSubtotal,
      gstAmount: computedGst,
      totalAmount: computedTotal,
      status: "pending",
    });

    return res.status(201).json({
      success: true,
      message: `Quote ${quoteRef} sent to Manager & Admin successfully.`,
      data: doc,
    });
  } catch (error) {
    console.error("Create SubmittedQuote error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to send quote to manager.",
    });
  }
}

// GET /api/submitted-quotes
// Manager & Admin see ALL submitted quotes; Salesperson sees only their own sent quotes
export async function getSubmittedQuotes(req, res) {
  try {
    const user = req.user;
    const isManagerOrAdmin = user.role === "admin" || user.role === "manager";
    const statusFilter = String(req.query.status || "").toLowerCase().trim();

    const baseQuery = {};
    if (!isManagerOrAdmin) {
      baseQuery.salespersonId = String(
        user.userId || user.id || user.username || "unknown"
      );
    }

    const listQuery = { ...baseQuery };
    if (statusFilter === "pending" || statusFilter === "read") {
      listQuery.status = statusFilter;
    }

    const [quotes, totalAll, totalPending, totalRead] = await Promise.all([
      SubmittedQuote.find(listQuery).sort({ createdAt: -1 }).lean(),
      SubmittedQuote.countDocuments(baseQuery),
      SubmittedQuote.countDocuments({ ...baseQuery, status: "pending" }),
      SubmittedQuote.countDocuments({ ...baseQuery, status: "read" }),
    ]);

    return res.json({
      success: true,
      counts: {
        all: totalAll,
        pending: totalPending,
        read: totalRead,
      },
      data: quotes,
    });
  } catch (error) {
    console.error("Get SubmittedQuotes error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch submitted quotes.",
    });
  }
}

// GET /api/submitted-quotes/unread-count
export async function getUnreadSubmittedQuotesCount(req, res) {
  try {
    const user = req.user;
    const isManagerOrAdmin = user.role === "admin" || user.role === "manager";

    const query = { status: "pending" };
    if (!isManagerOrAdmin) {
      query.salespersonId = String(
        user.userId || user.id || user.username || "unknown"
      );
    }

    const count = await SubmittedQuote.countDocuments(query);
    return res.json({ success: true, count });
  } catch (error) {
    console.error("Get unread count error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch unread count.",
    });
  }
}

// PATCH /api/submitted-quotes/:id/status (Manager & Admin only)
// Marks quote as "read" (Okay / Acknowledged) or back to "pending"
export async function updateSubmittedQuoteStatus(req, res) {
  try {
    const user = req.user;
    const { id } = req.params;
    const { status = "read", managerNote } = req.body || {};

    if (!["pending", "read"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Use "pending" or "read".',
      });
    }

    const update = { status };
    if (typeof managerNote === "string") {
      update.managerNote = managerNote.trim();
    }

    if (status === "read") {
      update.readBy = {
        userId: String(user.userId || user.id || ""),
        name: user.name || user.username || "Manager",
        role: user.role || "manager",
      };
      update.readAt = new Date();
    } else {
      update.readBy = { userId: "", name: "", role: "" };
      update.readAt = null;
    }

    const updated = await SubmittedQuote.findByIdAndUpdate(
      id,
      { $set: update },
      { new: true }
    ).lean();

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Submitted quote not found.",
      });
    }

    return res.json({
      success: true,
      message:
        status === "read"
          ? `Quote ${updated.quoteRef} marked as Read / Okay.`
          : `Quote ${updated.quoteRef} moved back to Pending.`,
      data: updated,
    });
  } catch (error) {
    console.error("Update SubmittedQuote status error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to update quote status.",
    });
  }
}

// DELETE /api/submitted-quotes/:id (Manager & Admin only)
export async function deleteSubmittedQuote(req, res) {
  try {
    const { id } = req.params;
    const deleted = await SubmittedQuote.findByIdAndDelete(id).lean();
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Submitted quote not found.",
      });
    }
    return res.json({
      success: true,
      message: `Quote ${deleted.quoteRef} deleted.`,
    });
  } catch (error) {
    console.error("Delete SubmittedQuote error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to delete quote.",
    });
  }
}
