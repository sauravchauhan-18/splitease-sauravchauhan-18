import mongoose from 'mongoose';
import Expense from '../models/Expense.js';
import Group from '../models/Group.js';
import { calculateSettlements } from '../utils/calculateSettlements.js';

const owner = (req) => ({ _id: req.params.id, owner: req.user.id });
const validId = (id) => mongoose.isValidObjectId(id);
const cleanMembers = (members) => Array.isArray(members) ? [...new Map(members.map((value) => String(value).trim()).filter(Boolean).map((name) => [name.toLowerCase(), name])).values()] : [];
const memberName = (members, name) => members.find((member) => member.toLowerCase() === String(name || '').trim().toLowerCase());

export async function listGroups(req, res, next) {
  try { return res.json(await Group.find({ owner: req.user.id }).sort({ updatedAt: -1 })); } catch (error) { return next(error); }
}

export async function createGroup(req, res, next) {
  try {
    const name = String(req.body?.name || '').trim();
    const members = cleanMembers(req.body?.members);
    if (!name || name.length > 60 || members.length < 2 || members.length > 6) return res.status(400).json({ message: 'Enter a group name and 2–6 unique members.' });
    return res.status(201).json(await Group.create({ name, members, owner: req.user.id }));
  } catch (error) { return next(error); }
}

export async function deleteGroup(req, res, next) {
  try {
    if (!validId(req.params.id)) return res.status(404).json({ message: 'Group not found.' });
    const group = await Group.findOneAndDelete(owner(req));
    if (!group) return res.status(404).json({ message: 'Group not found.' });
    await Expense.deleteMany({ group: group.id });
    return res.status(204).end();
  } catch (error) { return next(error); }
}

async function findOwnedGroup(req, res) {
  if (!validId(req.params.id)) { res.status(404).json({ message: 'Group not found.' }); return null; }
  const group = await Group.findOne(owner(req));
  if (!group) res.status(404).json({ message: 'Group not found.' });
  return group;
}

export async function listExpenses(req, res, next) {
  try {
    const group = await findOwnedGroup(req, res);
    if (!group) return;
    return res.json(await Expense.find({ group: group.id }).sort({ date: -1, createdAt: -1 }));
  } catch (error) { return next(error); }
}

export async function getSettlements(req, res, next) {
  try {
    const group = await findOwnedGroup(req, res);
    if (!group) return;
    const expenses = await Expense.find({ group: group.id }).select('paidBy amount');
    return res.json(calculateSettlements(group.members, expenses));
  } catch (error) { return next(error); }
}

export async function createExpense(req, res, next) {
  try {
    const group = await findOwnedGroup(req, res);
    if (!group) return;
    const description = String(req.body?.description || '').trim();
    const amount = Number(req.body?.amount);
    const paidBy = memberName(group.members, req.body?.paidBy);
    if (!description || description.length > 60 || !Number.isFinite(amount) || amount <= 0 || !paidBy) return res.status(400).json({ message: 'Enter a description, positive amount, and payer who belongs to this group.' });
    return res.status(201).json(await Expense.create({ group: group.id, description, amount, paidBy, date: req.body?.date || undefined }));
  } catch (error) { return next(error); }
}

export async function updateExpense(req, res, next) {
  try {
    const group = await findOwnedGroup(req, res);
    if (!group) return;
    if (!validId(req.params.expenseId)) return res.status(404).json({ message: 'Expense not found.' });
    const expense = await Expense.findOne({ _id: req.params.expenseId, group: group.id });
    if (!expense) return res.status(404).json({ message: 'Expense not found.' });
    const description = String(req.body?.description || '').trim();
    const amount = Number(req.body?.amount);
    const paidBy = memberName(group.members, req.body?.paidBy);
    if (!description || description.length > 60 || !Number.isFinite(amount) || amount <= 0 || !paidBy) return res.status(400).json({ message: 'Enter a description, positive amount, and payer who belongs to this group.' });
    expense.description = description;
    expense.amount = amount;
    expense.paidBy = paidBy;
    if (req.body?.date) expense.date = new Date(req.body.date);
    return res.json(await expense.save());
  } catch (error) { return next(error); }
}

export async function deleteExpense(req, res, next) {
  try {
    const group = await findOwnedGroup(req, res);
    if (!group) return;
    if (!validId(req.params.expenseId)) return res.status(404).json({ message: 'Expense not found.' });
    const deleted = await Expense.findOneAndDelete({ _id: req.params.expenseId, group: group.id });
    if (!deleted) return res.status(404).json({ message: 'Expense not found.' });
    return res.status(204).end();
  } catch (error) { return next(error); }
}
