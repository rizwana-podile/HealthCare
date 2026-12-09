import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IInventory extends Document {
  medicineId: Types.ObjectId;
  batchNumber: string;
  supplierId?: Types.ObjectId;
  quantityAvailable: number;
  unitCost: number;
  sellingPrice: number;
  expiryDate: Date;
  receivedDate: Date;
  status: 'Available' | 'Low Stock' | 'Expired' | 'Depleted';
  createdAt: Date;
  updatedAt: Date;
}

const inventorySchema = new Schema<IInventory>(
  {
    medicineId: { type: Schema.Types.ObjectId, ref: 'Medicine', required: true, index: true },
    batchNumber: { type: String, required: true, trim: true },
    supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier' },
    quantityAvailable: { type: Number, required: true, min: 0 },
    unitCost: { type: Number, required: true, min: 0 },
    sellingPrice: { type: Number, required: true, min: 0 },
    expiryDate: { type: Date, required: true, index: true },
    receivedDate: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ['Available', 'Low Stock', 'Expired', 'Depleted'],
      default: 'Available',
      index: true,
    },
  },
  { timestamps: true },
);

inventorySchema.index({ medicineId: 1, batchNumber: 1 }, { unique: true });

export const Inventory = mongoose.model<IInventory>('Inventory', inventorySchema);
