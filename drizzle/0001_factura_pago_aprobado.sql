CREATE TRIGGER invoices_validate_payment
BEFORE INSERT ON invoices
WHEN NOT EXISTS (
  SELECT 1
  FROM payments
  WHERE id = NEW.payment_id
    AND order_id = NEW.order_id
    AND status = 'APPROVED'
    AND amount_cents = NEW.total_cents
)
BEGIN
  SELECT RAISE(ABORT, 'La factura requiere un pago aprobado del pedido por el total');
END;
--> statement-breakpoint
CREATE TRIGGER payments_protect_invoiced
BEFORE UPDATE OF status, amount_cents ON payments
WHEN (NEW.status IS NOT OLD.status OR NEW.amount_cents IS NOT OLD.amount_cents)
  AND EXISTS (SELECT 1 FROM invoices WHERE order_id = OLD.order_id AND payment_id = OLD.id)
BEGIN
  SELECT RAISE(ABORT, 'No se puede cambiar el estado ni el importe de un pago facturado');
END;
--> statement-breakpoint
CREATE TRIGGER invoices_protect_amounts
BEFORE UPDATE OF order_id, payment_id, total_cents ON invoices
BEGIN
  SELECT RAISE(ABORT, 'No se puede cambiar el pedido, el pago ni el total de una factura');
END;
