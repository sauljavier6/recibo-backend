import { Router } from 'express';
import authRoutes from './auth/authRoutes';
import ordenesRoutes from './ordenes/ordenesRoutes';
import productRoutes from './product/productRoutes';

const router = Router();


// Prefijos para cada grupo de rutas
router.use('/auth', authRoutes);
router.use('/orden', ordenesRoutes);
router.use('/products', productRoutes);


export default router;