import mongoose from 'mongoose';

const groupSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  members: {
    type: [{ type: String, trim: true, maxlength: 40 }],
    validate: {
      validator: (members) => members.length >= 2 && members.length <= 6 && members.every(Boolean)
        && new Set(members.map((name) => name.toLowerCase())).size === members.length,
      message: 'A group needs 2–6 unique, non-empty member names.',
    },
  },
}, { timestamps: true });

export default mongoose.model('Group', groupSchema);
