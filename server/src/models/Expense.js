import mongoose from 'mongoose';

const expenseSchema = new mongoose.Schema({
  group: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true, index: true },
  description: { type: String, required: true, trim: true, minlength: 1, maxlength: 60 },
  amount: { type: Number, required: true, min: 0.01, validate: Number.isFinite },
  paidBy: { type: String, required: true, trim: true, maxlength: 40 },
  date: { type: Date, default: Date.now },
}, { timestamps: true });

expenseSchema.index({ group: 1, date: -1, createdAt: -1 });
export default mongoose.model('Expense', expenseSchema);
