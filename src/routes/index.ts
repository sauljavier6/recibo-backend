import { Router } from 'express';
import authRoutes from './auth/authRoutes';
import ordenesRoutes from './ordenes/ordenesRoutes';

const router = Router();


// Prefijos para cada grupo de rutas
router.use('/auth', authRoutes);
router.use('/orden', ordenesRoutes);


export default router;