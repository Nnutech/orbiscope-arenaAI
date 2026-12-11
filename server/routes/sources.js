import express from 'express';
import { getSources, createSource } from '../controllers/index.js';

const router = express.Router();

router.get('/', getSources);
router.post('/', createSource);

export default router;
