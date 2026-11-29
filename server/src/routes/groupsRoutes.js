import { Router } from 'express';
import { createExpense, createGroup, deleteExpense, deleteGroup, listExpenses, listGroups, updateExpense } from '../controllers/groupsController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);
router.get('/', listGroups);
router.post('/', createGroup);
router.delete('/:id', deleteGroup);
router.get('/:id/expenses', listExpenses);
router.post('/:id/expenses', createExpense);
router.put('/:id/expenses/:expenseId', updateExpense);
router.delete('/:id/expenses/:expenseId', deleteExpense);
export default router;
