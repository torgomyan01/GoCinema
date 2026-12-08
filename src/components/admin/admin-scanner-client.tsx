'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  QrCode,
  CheckCircle,
  XCircle,
  Ticket,
  User,
  Calendar,
  Clock,
  MapPin,
  Film,
  ShoppingCart,
  Check,
  X,
  AlertCircle,
  Phone,
  Mail,
  DollarSign,
  CreditCard,
  Plus,
  Maximize2,
  ArrowRight,
  ScanLine,
  Trash2,
  ChevronDown,
  ArrowLeft,
  Gift,
} from 'lucide-react';
import { Banknote } from 'lucide-react';
import TicketCard from './ticket-card';
import TicketsEntryFullscreen from './tickets-entry-fullscreen';
import ProductScanSaleModal from './product-scan-sale-modal';
import TicketPreOrderScanModal from './ticket-preorder-scan-modal';
import PaymentPanel, { type PaymentMethod } from './box-office-payment-panel';
import ScannerCustomerBonus from './scanner-customer-bonus';
import { formatPoints, TIER_LABELS_HY } from '@/lib/bonus-labels';
import { getBoxOfficeProducts } from '@/app/actions/box-office';
import { closeScannerSession } from '@/app/actions/scanner-sessions';
import {
  getOrderOrTicketByQR,
  markTicketAsUsed,
  unmarkTicketAsUsed,
  markAllTicketsInOrderAsUsed,
  payReservationAtCounter,
  addTicketProducts,
  lookupPreOrderProductQrForTicket,
  completeTicketEntry,
  attachTicketPreOrderQrs,
  removeTicketOrderItem,
  confirmTicketEntryFulfillment,
  confirmOrderEntryFulfillment,
  getCustomerTicketsForScanner,
  mergeReservedTicketsIntoOrder,
  lookupPreOrderProductQrForOrder,
  attachOrderPreOrderQrs,
  type CustomerScannerTicketRow,
} from '@/app/actions/scanner';
import { cancelBoxOfficeTicket } from '@/app/actions/box-office';
import { lookupSaleProductByQr } from '@/app/actions/products';
import { buildProductSaleInput, isHdmAgentEnabled } from '@/lib/hdm-agent';
import {
  submitReturnFiscal,
  submitSaleFiscal,
  type FiscalNotice,
} from '@/lib/fiscal-flow';
import {
  buildOrderScanAggregate,
  collectOrderProductLines,
  orderNeedsQrScan,
  orderQrScanProgress,
  ticketNeedsQrScan,
  ticketQrScanProgress,
} from '@/lib/preorder-entry';
import { isQuantityOnlyProduct } from '@/lib/product-units';
import { formatPrice } from '@/lib/format';
import Image from 'next/image';

interface ScannerFiscalData {
  orderId: number | null;
  ticketId?: number;
  paymentMethod: 'cash' | 'card';
  total: number;
  lines: Array<{
    name: string;
    price: number;
    qty: number;
    eMark?: string | null;
    isTicket?: boolean;
  }>;
  needsFulfillmentConfirm?: boolean;
}

async function fireScannerFiscal(
  fiscal: ScannerFiscalData | null | undefined
): Promise<FiscalNotice | null> {
  if (!fiscal || !isHdmAgentEnabled()) return null;
  if (!fiscal.lines || fiscal.lines.length === 0 || fiscal.total <= 0) {
    return null;
  }
  return submitSaleFiscal({
    input: buildProductSaleInput({
      paymentMethod: fiscal.paymentMethod,
      total: fiscal.total,
      lines: fiscal.lines,
    }),
    source: 'scanner',
    orderId: fiscal.orderId ?? undefined,
    ticketId: fiscal.ticketId ?? undefined,
  });
}

interface AdminScannerClientProps {
  user: {
    id: string;
    name?: string | null;
    email?: string | null;
    phone?: string | null;
    role: string;
  };
  session: {
    id: number;
    qrCode: string;
    status: string;
    customerName?: string | null;
    customerPhone?: string | null;
    movieTitle?: string | null;
  };
}

interface ScannerWindow {
  id: string;
  scannedData: any | null;
  isLoading: boolean;
  error: string | null;
  isMarking: boolean;
  qrCode?: string;
  checkedTickets?: Set<string>;
  qrCheckedTickets?: Record<string, string[]>;
}

export default function AdminScannerClient({
  user,
  session,
}: AdminScannerClientProps) {
  const router = useRouter();
  const sessionWindowId = `session-${session.id}`;
  const [windows, setWindows] = useState<ScannerWindow[]>([
    {
      id: sessionWindowId,
      scannedData: null,
      isLoading: true,
      error: null,
      isMarking: false,
      qrCode: session.qrCode,
      checkedTickets: new Set(),
      qrCheckedTickets: {},
    },
  ]);
  const [activeWindowId, setActiveWindowId] = useState<string | null>(
    sessionWindowId
  );
  const [isClosingSession, setIsClosingSession] = useState(false);

  // Դրամարկղ-վճարման վիճակ (ակտիվ պատուհանի համար)
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
  const [payCash, setPayCash] = useState<number | ''>('');
  const [payBonusPoints, setPayBonusPoints] = useState(0);
  const [isPaying, setIsPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  // Մուտքի կետում ապրանքների վաճառք
  const [scannerProducts, setScannerProducts] = useState<
    {
      id: number;
      name: string;
      price: number;
      category: string;
      image?: string | null;
      stock: number;
    }[]
  >([]);
  const [productModalTicketId, setProductModalTicketId] = useState<
    number | null
  >(null);
  const [productModalStatus, setProductModalStatus] = useState<string>('paid');
  const [isAddingProducts, setIsAddingProducts] = useState(false);
  const [productError, setProductError] = useState<string | null>(null);

  const [scanModalTicket, setScanModalTicket] = useState<any | null>(null);
  const [isCompletingEntry, setIsCompletingEntry] = useState(false);
  const [entryError, setEntryError] = useState<string | null>(null);
  const [removingOrderItemId, setRemovingOrderItemId] = useState<number | null>(
    null
  );

  const [customerTicketsModalOpen, setCustomerTicketsModalOpen] =
    useState(false);
  const [customerTickets, setCustomerTickets] = useState<
    CustomerScannerTicketRow[]
  >([]);
  const [customerTicketsLoading, setCustomerTicketsLoading] = useState(false);
  const [customerTicketsError, setCustomerTicketsError] = useState<
    string | null
  >(null);
  const [selectedMergeTicketIds, setSelectedMergeTicketIds] = useState<
    Set<number>
  >(new Set());
  const [isMergingTickets, setIsMergingTickets] = useState(false);
  const [ticketsFullscreenOpen, setTicketsFullscreenOpen] = useState(false);
  const [cancellingTicketId, setCancellingTicketId] = useState<number | null>(
    null
  );
  const [customerInfoOpen, setCustomerInfoOpen] = useState(false);
  const resultPanelRef = useRef<HTMLDivElement>(null);
  const bootstrappedQrRef = useRef<string | null>(null);

  // Ակտիվ պատուհանը փոխվելիս զրոյացնում ենք վճարման դաշտերը
  useEffect(() => {
    setPayMethod('cash');
    setPayCash('');
    setPayBonusPoints(0);
    setPayError(null);
    setCustomerInfoOpen(false);
  }, [activeWindowId]);

  // Նոր սկանից հետո վճարման դաշտերը զրոյացնել
  const activeQrCode = windows.find((w) => w.id === activeWindowId)?.qrCode;
  useEffect(() => {
    setPayBonusPoints(0);
    setPayCash('');
    setPayError(null);
    setCustomerInfoOpen(false);
  }, [activeQrCode]);

  useEffect(() => {
    void (async () => {
      const result = await getBoxOfficeProducts();
      if (result.success) {
        setScannerProducts(
          result.products as {
            id: number;
            name: string;
            price: number;
            category: string;
            image?: string | null;
            stock: number;
          }[]
        );
      }
    })();
  }, []);

  // Սեսիայի QR-ով բեռնում (մեկ անգամ՝ մեկնարկին)
  useEffect(() => {
    if (!session.qrCode) return;
    if (bootstrappedQrRef.current === session.qrCode) return;
    bootstrappedQrRef.current = session.qrCode;
    void handleScanSuccess(sessionWindowId, session.qrCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id, session.qrCode, sessionWindowId]);

  const goBackToScanner = () => {
    router.push('/admin/scanner');
  };

  const handleCloseSession = async () => {
    if (
      !window.confirm(
        'Փակե՞լ այս սպասարկման պատուհանը։ Հետագայում նորից պետք կլինի սկանավորել։'
      )
    ) {
      return;
    }
    setIsClosingSession(true);
    try {
      await closeScannerSession(session.id);
      router.push('/admin/scanner');
    } catch (err) {
      console.error(err);
      setIsClosingSession(false);
    }
  };

  const handlePayReservation = async (
    windowId: string,
    payableTotal: number,
    bonusPointsToUse: number
  ) => {
    const win = windows.find((w) => w.id === windowId);
    if (!win || !win.scannedData) return;
    const orderId =
      win.scannedData.type === 'order'
        ? win.scannedData.data.id
        : win.scannedData.data.order?.id;
    if (!orderId) {
      setPayError('Պատվերը չի գտնվել');
      return;
    }

    if (payMethod === 'cash') {
      const received = payCash === '' ? NaN : Number(payCash);
      if (!Number.isFinite(received) || received < payableTotal) {
        setPayError(
          'Ստացված կանխիկ գումարը չի կարող պակաս լինել վճարվող գումարից'
        );
        return;
      }
    }

    setIsPaying(true);
    setPayError(null);
    try {
      const result = await payReservationAtCounter({
        orderId,
        method: payMethod,
        amountPaid: payMethod === 'cash' ? Number(payCash) : undefined,
        bonusPointsToUse,
      });
      if (result.success) {
        setPayCash('');
        setPayBonusPoints(0);
        setPayMethod('cash');
        const fiscalNotice = await fireScannerFiscal(
          (result as { fiscal?: ScannerFiscalData | null }).fiscal
        );
        await handleScanSuccess(windowId, `ORDER-${orderId}`);
        alert(
          `${result.message}${
            payMethod === 'cash' && result.change
              ? ` • Մանր՝ ${result.change.toLocaleString()} ֏`
              : ''
          }${fiscalNotice?.message ? `\n${fiscalNotice.message}` : ''}`
        );
      } else {
        setPayError(result.error || 'Վճարումը մշակելիս սխալ է տեղի ունեցել');
      }
    } catch (err) {
      console.error('Error paying reservation:', err);
      setPayError('Վճարումը մշակելիս սխալ է տեղի ունեցել');
    } finally {
      setIsPaying(false);
    }
  };

  const updateWindow = (windowId: string, updates: Partial<ScannerWindow>) => {
    setWindows((prev) =>
      prev.map((w) => (w.id === windowId ? { ...w, ...updates } : w))
    );
  };

  const handleScanSuccess = async (windowId: string, qrData: string) => {
    const currentWindow = windows.find((w) => w.id === windowId);
    const previousCheckedTickets = currentWindow?.checkedTickets || new Set();

    updateWindow(windowId, {
      isLoading: true,
      error: null,
      scannedData: null,
      qrCode: qrData,
      checkedTickets: previousCheckedTickets,
    });

    try {
      const result = await getOrderOrTicketByQR(qrData);
      if (result.success && result.data) {
        const latest = windows.find((w) => w.id === windowId);
        let restoredCheckedTickets = new Set<string>();

        if (latest?.qrCheckedTickets?.[qrData]) {
          restoredCheckedTickets = new Set(latest.qrCheckedTickets[qrData]);
        }

        updateWindow(windowId, {
          scannedData: {
            type: result.type,
            data: result.data,
          },
          isLoading: false,
          isMarking: false,
          qrCode: qrData,
          checkedTickets:
            restoredCheckedTickets.size > 0
              ? restoredCheckedTickets
              : previousCheckedTickets,
          qrCheckedTickets: latest?.qrCheckedTickets || {},
        });
      } else {
        updateWindow(windowId, {
          error: result.error || 'Տվյալները բեռնելիս սխալ է տեղի ունեցել',
          isLoading: false,
        });
      }
    } catch (err) {
      console.error('Error loading session data:', err);
      updateWindow(windowId, {
        error: 'Տվյալները բեռնելիս սխալ է տեղի ունեցել',
        isLoading: false,
      });
    }
  };

  const openScanModal = (ticket: any) => {
    setEntryError(null);
    setScanModalTicket(ticket);
  };

  const openOrderProductsScan = () => {
    if (!activeWindow?.scannedData || activeWindow.scannedData.type !== 'order') {
      return;
    }
    const order = activeWindow.scannedData.data;
    const tickets = order.tickets ?? [];
    if (!orderNeedsQrScan(tickets)) return;
    const aggregate = buildOrderScanAggregate(Number(order.id), tickets);
    if (!aggregate.orderItems?.length) return;
    openScanModal(aggregate);
  };

  const requireProductsScannedOrPrompt = (
    scannedData: ScannerWindow['scannedData'] = activeWindow?.scannedData ?? null
  ): boolean => {
    if (!scannedData) return true;
    if (scannedData.type === 'order') {
      const tickets = scannedData.data.tickets ?? [];
      if (!orderNeedsQrScan(tickets)) return true;
      const progress = orderQrScanProgress(tickets);
      alert(
        `Նախ պետք է սկանավորել ապրանքների QR-ները (${progress.done}/${progress.total})։ Միայն դրանից հետո կարելի է անցկացնել տոմսերը։`
      );
      const aggregate = buildOrderScanAggregate(
        Number(scannedData.data.id),
        tickets
      );
      if (aggregate.orderItems?.length) openScanModal(aggregate);
      return false;
    }
    const ticket = scannedData.data;
    if (!ticketNeedsQrScan(ticket)) return true;
    const progress = ticketQrScanProgress(ticket);
    alert(
      `Նախ պետք է սկանավորել ապրանքների QR-ները (${progress.done}/${progress.total})։ Միայն դրանից հետո կարելի է անցկացնել տոմսը։`
    );
    openScanModal(ticket);
    return false;
  };

  const closeScanModal = () => {
    setScanModalTicket(null);
    setEntryError(null);
  };

  const handleRemoveOrderItem = async (orderItem: any, _ticketId: number) => {
    if (!activeWindow?.qrCode) return;

    const label = `${orderItem.product?.name ?? 'Ապրանք'} x${orderItem.quantity}`;
    if (
      !window.confirm(
        `Հեռացնե՞լ «${label}»-ը պատվերից։\nԳումարը կնվազի վճարման ընդհանուրից։`
      )
    ) {
      return;
    }

    setRemovingOrderItemId(orderItem.id);
    try {
      const result = await removeTicketOrderItem(orderItem.id);
      if (result.success) {
        setScanModalTicket((prev: any | null) => {
          if (!prev) return prev;
          const updated = {
            ...prev,
            orderItems: (prev.orderItems ?? []).filter(
              (i: { id: number }) => i.id !== orderItem.id
            ),
          };
          return ticketNeedsQrScan(updated) ? updated : null;
        });
        await handleScanSuccess(activeWindow.id, activeWindow.qrCode);
        if (result.message) alert(result.message);
      } else {
        alert(result.error || 'Ապրանքը հեռացնելիս սխալ է տեղի ունեցել');
      }
    } catch (err) {
      console.error('Error removing order item:', err);
      alert('Ապրանքը հեռացնելիս սխալ է տեղի ունեցել');
    } finally {
      setRemovingOrderItemId(null);
    }
  };

  const runEntryFiscal = async (
    windowId: string,
    fiscal: ScannerFiscalData | null | undefined,
    isOrder: boolean,
    orderOrTicketId: number
  ) => {
    if (!fiscal) return null;

    const notice = await fireScannerFiscal(fiscal);
    if (fiscal.needsFulfillmentConfirm) {
      const shouldConfirm = !isHdmAgentEnabled() || notice?.type === 'success';
      if (shouldConfirm) {
        if (isOrder) {
          await confirmOrderEntryFulfillment(orderOrTicketId);
        } else {
          await confirmTicketEntryFulfillment(orderOrTicketId);
        }
      }
    }
    return notice?.message ?? null;
  };

  const handleAttachReservedQrs = async (
    items: Array<{ orderItemId: number; qrCodes: string[]; quantity: number }>
  ) => {
    if (!scanModalTicket || !activeWindow?.qrCode) return;

    setIsCompletingEntry(true);
    setEntryError(null);
    try {
      const orderId = Number(scanModalTicket._orderId);
      const result = scanModalTicket._orderScan && Number.isFinite(orderId)
        ? await attachOrderPreOrderQrs({ orderId, items })
        : await attachTicketPreOrderQrs({
            ticketId: Number(scanModalTicket.id),
            items,
          });

      if (result.success) {
        closeScanModal();
        await handleScanSuccess(activeWindow.id, activeWindow.qrCode);
        alert(result.message || 'QR-ները կցվեցին');
      } else {
        setEntryError(result.error || 'QR-ները կցելիս սխալ է տեղի ունեցել');
      }
    } catch (err) {
      console.error('Error attaching reserved QRs:', err);
      setEntryError('QR-ները կցելիս սխալ է տեղի ունեցել');
    } finally {
      setIsCompletingEntry(false);
    }
  };

  const handleScanModalComplete = (
    items: Array<{ orderItemId: number; qrCodes: string[]; quantity: number }>
  ) => {
    // Պատվերի ագրեգացված սկան՝ միշտ միայն QR կցում (մուտքը՝ տոմսերի նշումով)
    if (scanModalTicket?._orderScan) {
      void handleAttachReservedQrs(items);
      return;
    }
    if (
      scanModalTicket?.status === 'reserved' ||
      scanModalTicket?.status === 'awaiting_payment'
    ) {
      void handleAttachReservedQrs(items);
    } else {
      void handleCompleteTicketEntry(items);
    }
  };

  const handleCompleteTicketEntry = async (
    items: Array<{ orderItemId: number; qrCodes: string[]; quantity: number }>
  ) => {
    if (!scanModalTicket || !activeWindow?.qrCode) return;

    setIsCompletingEntry(true);
    setEntryError(null);
    try {
      const result = await completeTicketEntry({
        ticketId: Number(scanModalTicket.id),
        items,
      });

      if (result.success) {
        const fiscalMessage = await runEntryFiscal(
          activeWindow.id,
          (result as { fiscal?: ScannerFiscalData | null }).fiscal,
          false,
          Number(scanModalTicket.id)
        );
        closeScanModal();
        await handleScanSuccess(activeWindow.id, activeWindow.qrCode);
        alert(
          `${result.message || 'Մուտքը հաստատված է'}${
            fiscalMessage ? `\n${fiscalMessage}` : ''
          }`
        );
      } else {
        setEntryError(result.error || 'Մուտքը հաստատելիս սխալ է տեղի ունեցել');
      }
    } catch (err) {
      console.error('Error completing ticket entry:', err);
      setEntryError('Մուտքը հաստատելիս սխալ է տեղի ունեցել');
    } finally {
      setIsCompletingEntry(false);
    }
  };

  const handleMarkTicketUsed = async (ticketId: number): Promise<boolean> => {
    const win = activeWindow;
    if (!win || !win.scannedData || !win.qrCode) return false;

    const ticket =
      win.scannedData.type === 'order'
        ? (win.scannedData.data.tickets ?? []).find(
            (t: any) => Number(t.id) === ticketId
          )
        : win.scannedData.data;

    if (!ticket) return false;
    if (ticket.status === 'used') return true;
    if (ticket.status !== 'paid') {
      alert('Տոմսը նախ պետք է վճարվի դրամարկղում');
      return false;
    }

    // Եթե կան չսկանավորված QR ապրանքներ՝ պարտադիր սկան նախ
    if (!requireProductsScannedOrPrompt(win.scannedData)) {
      return false;
    }

    try {
      const result = await markTicketAsUsed(ticketId);
      if (result.success) {
        const fiscalMessage = await runEntryFiscal(
          win.id,
          (result as { fiscal?: ScannerFiscalData | null }).fiscal,
          false,
          ticketId
        );
        await handleScanSuccess(win.id, win.qrCode);
        if (fiscalMessage) alert(fiscalMessage);
        return true;
      }
      alert(result.error || 'Տոմսը նշելիս սխալ է տեղի ունեցել');
      return false;
    } catch (err) {
      console.error('Error marking ticket as used:', err);
      alert('Տոմսը նշելիս սխալ է տեղի ունեցել');
      return false;
    }
  };

  const handleUnmarkTicketUsed = async (ticketId: number): Promise<boolean> => {
    const win = activeWindow;
    if (!win || !win.scannedData || !win.qrCode) return false;

    const ticket =
      win.scannedData.type === 'order'
        ? (win.scannedData.data.tickets ?? []).find(
            (t: any) => Number(t.id) === ticketId
          )
        : win.scannedData.data;

    if (!ticket) return false;
    if (ticket.status !== 'used') return true;

    try {
      const result = await unmarkTicketAsUsed(ticketId);
      if (result.success) {
        await handleScanSuccess(win.id, win.qrCode);
        return true;
      }
      alert(result.error || 'Տոմսը վերադարձնելիս սխալ է տեղի ունեցել');
      return false;
    } catch (err) {
      console.error('Error unmarking ticket as used:', err);
      alert('Տոմսը վերադարձնելիս սխալ է տեղի ունեցել');
      return false;
    }
  };

  const handleTicketEntryChange = async (
    ticketId: number,
    checked: boolean
  ): Promise<boolean> => {
    if (checked) {
      return handleMarkTicketUsed(ticketId);
    }
    return handleUnmarkTicketUsed(ticketId);
  };

  const handleCancelTicket = async (ticketId: number): Promise<boolean> => {
    const win = activeWindow;
    if (!win?.qrCode) return false;

    setCancellingTicketId(ticketId);
    try {
      const result = await cancelBoxOfficeTicket(ticketId);
      if (result.success) {
        if (isHdmAgentEnabled() && result.returnFiscal) {
          const refundAmount = Number(result.returnFiscal.amount);
          if (Number.isFinite(refundAmount) && refundAmount > 0) {
            const notice = await submitReturnFiscal({
              input: {
                crn: result.returnFiscal.crn,
                returnTicketId: result.returnFiscal.rseq,
                paymentMethod: result.returnFiscal.paymentMethod,
                amount: refundAmount,
              },
              source: 'box_office',
              ticketId,
              orderId: result.orderId ?? null,
            });
            if (notice.message) {
              alert(notice.message);
            }
          }
        }
        await handleScanSuccess(win.id, win.qrCode);
        return true;
      }
      alert(result.error || 'Տոմսը չեղարկելիս սխալ է տեղի ունեցել');
      return false;
    } catch (err) {
      console.error('Error cancelling ticket:', err);
      alert('Տոմսը չեղարկելիս սխալ է տեղի ունեցել');
      return false;
    } finally {
      setCancellingTicketId(null);
    }
  };

  const handleMarkAsUsed = async (windowId: string) => {
    const window = windows.find((w) => w.id === windowId);
    if (!window || !window.scannedData) return;

    const isOrder = window.scannedData.type === 'order';

    if (!requireProductsScannedOrPrompt(window.scannedData)) return;

    updateWindow(windowId, { isMarking: true, error: null });

    try {
      let result;
      if (isOrder) {
        result = await markAllTicketsInOrderAsUsed(window.scannedData.data.id);
      } else {
        result = await markTicketAsUsed(window.scannedData.data.id);
      }

      if (result.success) {
        const fiscalMessage = await runEntryFiscal(
          windowId,
          (result as { fiscal?: ScannerFiscalData | null }).fiscal,
          isOrder,
          window.scannedData.data.id
        );

        const qrData = isOrder
          ? `ORDER-${window.scannedData.data.id}`
          : `TICKET-${window.scannedData.data.id}`;
        await handleScanSuccess(windowId, qrData);
        alert(
          `${result.message || 'Տոմս(եր)ը հաջողությամբ նշվեց(ին) որպես օգտագործված'}${
            fiscalMessage ? `\n${fiscalMessage}` : ''
          }`
        );
      } else {
        updateWindow(windowId, {
          error: result.error || 'Տոմսը նշելիս սխալ է տեղի ունեցել',
          isMarking: false,
        });
      }
    } catch (err) {
      console.error('Error marking ticket as used:', err);
      updateWindow(windowId, {
        error: 'Տոմսը նշելիս սխալ է տեղի ունեցել',
        isMarking: false,
      });
    }
  };

  const formatDate = (date: Date | string) => {
    const d = typeof date === 'string' ? new Date(date) : date;
    const weekdays = [
      'կիրակի',
      'երկուշաբթի',
      'երեքշաբթի',
      'չորեքշաբթի',
      'հինգշաբթի',
      'ուրբաթ',
      'շաբաթ',
    ];
    const months = [
      'հունվար',
      'փետրվար',
      'մարտ',
      'ապրիլ',
      'մայիս',
      'հունիս',
      'հուլիս',
      'օգոստոս',
      'սեպտեմբեր',
      'հոկտեմբեր',
      'նոյեմբեր',
      'դեկտեմբեր',
    ];
    return `${weekdays[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  };

  const formatTime = (date: Date | string) => {
    const d = typeof date === 'string' ? new Date(date) : date;
    return d.toLocaleTimeString('hy-AM', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusBadge = (status: string) => {
    const badges: Record<string, { label: string; color: string }> = {
      reserved: { label: 'Ամրագրված', color: 'bg-yellow-100 text-yellow-800' },
      awaiting_payment: {
        label: 'Սպասում է վճարման',
        color: 'bg-amber-100 text-amber-800',
      },
      paid: { label: 'Վճարված', color: 'bg-green-100 text-green-800' },
      used: { label: 'Օգտագործված', color: 'bg-blue-100 text-blue-800' },
      cancelled: { label: 'Չեղարկված', color: 'bg-red-100 text-red-800' },
      pending: { label: 'Սպասվում է', color: 'bg-gray-100 text-gray-800' },
      completed: { label: 'Ավարտված', color: 'bg-green-100 text-green-800' },
    };
    return (
      badges[status] || { label: status, color: 'bg-gray-100 text-gray-800' }
    );
  };

  const formatPhone = (phone: string | null | undefined): string => {
    if (!phone) return 'Չկա';
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length === 9 && cleaned.startsWith('0')) {
      const digits = cleaned.slice(1);
      return `0${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5, 8)}`;
    }
    return phone;
  };

  const getSeatTypeLabel = (seatType: string): string => {
    const types: Record<string, string> = {
      standard: 'Ստանդարտ',
      vip: 'VIP',
      disabled: 'Հասանելի',
    };
    return types[seatType] || seatType;
  };

  const getPaymentMethodLabel = (method: string): string => {
    const methods: Record<string, string> = {
      card: 'Քարտ',
      bank_transfer: 'Բանկային փոխանցում',
      cash: 'Կանխիկ',
    };
    return methods[method] || method;
  };

  const activeWindow = windows.find((w) => w.id === activeWindowId);

  const customerPayContext = useMemo(() => {
    if (!activeWindow?.scannedData) return null;
    const { type, data } = activeWindow.scannedData;
    const userId = data.user?.id ?? data.userId ?? null;
    let targetOrderId: number | null = null;
    if (type === 'order') {
      targetOrderId = data.id;
    } else {
      targetOrderId = data.order?.id ?? data.orderId ?? null;
    }
    if (!userId) return null;
    return {
      userId: Number(userId),
      targetOrderId:
        targetOrderId != null && Number.isFinite(Number(targetOrderId))
          ? Number(targetOrderId)
          : null,
    };
  }, [activeWindow?.scannedData]);

  const selectedMergeTotal = useMemo(() => {
    return customerTickets
      .filter((ticket) => selectedMergeTicketIds.has(ticket.id))
      .reduce((sum, ticket) => sum + ticket.price + ticket.productsTotal, 0);
  }, [customerTickets, selectedMergeTicketIds]);

  const productModalTicket = useMemo(() => {
    if (productModalTicketId === null || !activeWindow?.scannedData)
      return null;
    const { type, data } = activeWindow.scannedData;
    if (type === 'order') {
      return (
        data.tickets?.find(
          (t: { id: number }) => t.id === productModalTicketId
        ) ?? null
      );
    }
    if (data.id === productModalTicketId) return data;
    return null;
  }, [productModalTicketId, activeWindow?.scannedData]);

  const openProductModal = (ticketId: number, status: string) => {
    setProductModalStatus(status);
    setProductError(null);
    setProductModalTicketId(ticketId);
  };

  const closeProductModal = () => {
    setProductModalTicketId(null);
    setProductError(null);
  };

  const openCustomerTicketsModal = async () => {
    if (!customerPayContext) return;
    setCustomerTicketsModalOpen(true);
    setCustomerTicketsLoading(true);
    setCustomerTicketsError(null);
    setSelectedMergeTicketIds(new Set());
    try {
      const result = await getCustomerTicketsForScanner({
        userId: customerPayContext.userId,
        targetOrderId: customerPayContext.targetOrderId,
      });
      if (result.success) {
        setCustomerTickets(result.tickets);
      } else {
        setCustomerTicketsError(result.error);
      }
    } catch (err) {
      console.error('Error loading customer tickets:', err);
      setCustomerTicketsError('Տոմսերը բեռնելիս սխալ է տեղի ունեցել');
    } finally {
      setCustomerTicketsLoading(false);
    }
  };

  const closeCustomerTicketsModal = () => {
    setCustomerTicketsModalOpen(false);
    setCustomerTickets([]);
    setCustomerTicketsError(null);
    setSelectedMergeTicketIds(new Set());
  };

  const toggleMergeTicket = (ticketId: number) => {
    setSelectedMergeTicketIds((prev) => {
      const next = new Set(prev);
      if (next.has(ticketId)) next.delete(ticketId);
      else next.add(ticketId);
      return next;
    });
  };

  const handleMergeTicketsIntoOrder = async () => {
    if (!customerPayContext?.targetOrderId || !activeWindowId) return;
    const ticketIds = Array.from(selectedMergeTicketIds);
    if (ticketIds.length === 0) return;

    setIsMergingTickets(true);
    setCustomerTicketsError(null);
    try {
      const result = await mergeReservedTicketsIntoOrder({
        targetOrderId: customerPayContext.targetOrderId,
        ticketIds,
      });
      if (result.success) {
        closeCustomerTicketsModal();
        await handleScanSuccess(
          activeWindowId,
          `ORDER-${customerPayContext.targetOrderId}`
        );
        alert(result.message || 'Տոմսերը ավելացվեցին պատվերին');
      } else {
        setCustomerTicketsError(result.error);
      }
    } catch (err) {
      console.error('Error merging tickets:', err);
      setCustomerTicketsError('Տոմսերը միավորելիս սխալ է տեղի ունեցել');
    } finally {
      setIsMergingTickets(false);
    }
  };

  const handleSubmitScannerProducts = async (payload: {
    units: string[];
    popcorn: {
      productId: number;
      quantity: number;
      excludeFromFiscal?: boolean;
    }[];
    payment?: { method: PaymentMethod; amountPaid: number };
  }) => {
    if (!productModalTicketId || !activeWindow?.qrCode) return;
    setIsAddingProducts(true);
    setProductError(null);
    try {
      const result = await addTicketProducts({
        ticketId: productModalTicketId,
        units: payload.units,
        popcorn: payload.popcorn,
        paymentMethod: payload.payment?.method,
        amountPaid: payload.payment?.amountPaid,
      });
      if (result.success) {
        const fiscalNotice = await fireScannerFiscal(
          (result as { fiscal?: ScannerFiscalData | null }).fiscal
        );
        closeProductModal();
        await handleScanSuccess(activeWindow.id, activeWindow.qrCode);
        if (fiscalNotice?.message) alert(fiscalNotice.message);
      } else {
        setProductError(result.error || 'Սխալ');
      }
    } catch {
      setProductError('Ապրանքները ավելացնելիս սխալ է տեղի ունեցել');
    } finally {
      setIsAddingProducts(false);
    }
  };

  const scannedUser = activeWindow?.scannedData?.data?.user;
  const customerLabel =
    scannedUser?.name?.trim() ||
    session.customerName?.trim() ||
    (session.movieTitle ? session.movieTitle : `Սեսիա #${session.id}`);
  const customerPhone =
    scannedUser?.phone || session.customerPhone || null;
  const bonusPoints = Math.max(
    0,
    Math.round(Number(scannedUser?.bonusPoints) || 0)
  );
  const bonusTierLabel = scannedUser?.bonusTier
    ? TIER_LABELS_HY[scannedUser.bonusTier] || scannedUser.bonusTier
    : null;
  const orderRefLabel =
    activeWindow?.scannedData?.type === 'order'
      ? `Պատվեր #${activeWindow.scannedData.data.id}`
      : activeWindow?.scannedData?.type === 'ticket'
        ? `Տոմս #${activeWindow.scannedData.data.id}`
        : session.qrCode;

  const renderCustomerInfoModal = () => {
    if (!customerInfoOpen || !activeWindow?.scannedData) return null;
    const data = activeWindow.scannedData.data;
    const isOrder = activeWindow.scannedData.type === 'order';
    const activeTickets = isOrder
      ? (data.tickets?.filter((t: any) => t.status !== 'cancelled') ?? [])
      : [];
    const ticketsTotal = activeTickets.reduce(
      (sum: number, t: any) => sum + (t.price || 0),
      0
    );
    const productsTotal = activeTickets.reduce((sum: number, t: any) => {
      const ticketProducts =
        t.orderItems?.reduce(
          (itemSum: number, item: any) => itemSum + item.price * item.quantity,
          0
        ) || 0;
      return sum + ticketProducts;
    }, 0);

    return (
      <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 p-3 sm:items-center sm:p-4">
        <div
          className="absolute inset-0"
          onClick={() => setCustomerInfoOpen(false)}
          aria-hidden
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Հաճախորդի տեղեկություն"
          className="relative z-10 flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        >
          <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-4 py-3">
            <h3 className="text-base font-bold text-gray-900">
              Հաճախորդի տեղեկություն
            </h3>
            <button
              type="button"
              onClick={() => setCustomerInfoOpen(false)}
              className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              aria-label="Փակել"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="space-y-4 overflow-y-auto p-4">
            <ScannerCustomerBonus user={data.user} />
            <div className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-gray-900">
                  {isOrder ? `Պատվեր #${data.id}` : `Տոմս #${data.id}`}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${getStatusBadge(data.status).color}`}
                >
                  {getStatusBadge(data.status).label}
                </span>
              </div>
              {data.user?.phone && (
                <a
                  href={`tel:${data.user.phone}`}
                  className="inline-flex items-center gap-2 font-medium text-purple-700 hover:underline"
                >
                  <Phone className="h-4 w-4" />
                  {formatPhone(data.user.phone)}
                </a>
              )}
              {data.user?.email && (
                <div className="flex items-center gap-2 text-gray-600">
                  <Mail className="h-4 w-4" />
                  {data.user.email}
                </div>
              )}
              <div className="flex items-center gap-2 text-gray-600">
                <Calendar className="h-4 w-4 text-gray-500" />
                Ստեղծվել է՝ {formatDate(data.createdAt)} {formatTime(data.createdAt)}
              </div>
              {isOrder ? (
                <>
                  <div className="flex items-center justify-between border-t border-gray-200 pt-2">
                    <span className="font-medium text-gray-900">Ընդհանուր</span>
                    <span className="text-lg font-bold text-green-600">
                      {(ticketsTotal + productsTotal).toLocaleString('hy-AM')} ֏
                    </span>
                  </div>
                  <div className="space-y-1 text-xs text-gray-500">
                    <div className="flex justify-between">
                      <span>Տոմսեր ({activeTickets.length})</span>
                      <span>{ticketsTotal.toLocaleString('hy-AM')} ֏</span>
                    </div>
                    {productsTotal > 0 && (
                      <div className="flex justify-between">
                        <span>Ապրանքներ</span>
                        <span>{productsTotal.toLocaleString('hy-AM')} ֏</span>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-between border-t border-gray-200 pt-2">
                  <span className="font-medium text-gray-900">Գին</span>
                  <span className="text-lg font-bold text-green-600">
                    {Number(data.price || 0).toLocaleString('hy-AM')} ֏
                  </span>
                </div>
              )}
            </div>
          </div>
          <div className="border-t border-gray-100 p-3">
            <button
              type="button"
              onClick={() => setCustomerInfoOpen(false)}
              className="w-full rounded-xl bg-purple-600 py-2.5 text-sm font-semibold text-white hover:bg-purple-700"
            >
              Փակել
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="p-2 sm:p-4">
      <div className="sticky top-0 z-30 -mx-2 mb-3 border-b border-gray-200/80 bg-gray-50/95 px-2 py-2 backdrop-blur sm:-mx-4 sm:px-4">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={goBackToScanner}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 sm:min-h-11 sm:px-3 sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            Հետ
          </button>
          <button
            type="button"
            disabled={isClosingSession || session.status !== 'open'}
            onClick={() => void handleCloseSession()}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50 sm:min-h-11 sm:px-3 sm:text-sm"
          >
            <X className="h-4 w-4" />
            Փակել
          </button>

          <button
            type="button"
            onClick={() => setCustomerInfoOpen(true)}
            disabled={!activeWindow?.scannedData}
            className="inline-flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1.5 text-left transition hover:bg-violet-100 disabled:opacity-50 sm:min-h-11 sm:max-w-md sm:px-3"
          >
            <User className="h-4 w-4 shrink-0 text-violet-600" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-bold text-gray-900 sm:text-sm">
                {customerLabel}
              </span>
              <span className="block truncate text-[11px] text-violet-700">
                {bonusPoints > 0 ? (
                  <>
                    <Gift className="mr-0.5 inline h-3 w-3" />
                    {formatPoints(bonusPoints)}
                    {bonusTierLabel ? ` · ${bonusTierLabel}` : ''}
                  </>
                ) : customerPhone ? (
                  formatPhone(customerPhone)
                ) : (
                  'Ինֆո / բոնուս'
                )}
              </span>
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-violet-500" />
          </button>

          {customerPayContext && (
            <button
              type="button"
              onClick={() => void openCustomerTicketsModal()}
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-purple-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-purple-700 transition hover:bg-purple-50 sm:min-h-11 sm:px-3 sm:text-sm"
            >
              <Ticket className="h-4 w-4" />
              <span className="hidden sm:inline">Այլ տոմսեր</span>
            </button>
          )}
        </div>
        {activeWindow?.scannedData && (
          <p className="mx-auto mt-1.5 max-w-6xl truncate text-[11px] text-gray-500 sm:text-xs">
            {orderRefLabel}
            {session.movieTitle ? ` · ${session.movieTitle}` : ''}
            {activeWindow.scannedData.type === 'order' &&
              ` · ${activeWindow.scannedData.data.tickets?.length || 0} տոմս`}
          </p>
        )}
      </div>

      {renderCustomerInfoModal()}

      {activeWindow ? (
        <div className="mx-auto max-w-6xl">
          <div ref={resultPanelRef} className="rounded-xl bg-white p-3 shadow-lg sm:p-4">
            {activeWindow.isLoading ? (
              <div className="py-12 text-center text-gray-500">
                <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-b-2 border-purple-600" />
                <p>Բեռնվում է...</p>
              </div>
            ) : activeWindow.error ? (
              <div className="rounded-lg border border-red-200 bg-red-50 p-4">
                <div className="flex items-start gap-3">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                  <div>
                    <p className="text-red-700">{activeWindow.error}</p>
                    <button
                      type="button"
                      onClick={() =>
                        void handleScanSuccess(activeWindow.id, session.qrCode)
                      }
                      className="mt-3 inline-flex items-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-700"
                    >
                      <ArrowRight className="h-4 w-4" />
                      Կրկին փորձել
                    </button>
                  </div>
                </div>
              </div>
            ) : !activeWindow.scannedData ? (
              <div className="py-12 text-center text-gray-500">
                <QrCode className="mx-auto mb-4 h-16 w-16 opacity-30" />
                <p>Տվյալները հասանելի չեն</p>
              </div>
            ) : activeWindow.scannedData.type === 'order' ? (
              <div className="space-y-3">
                {/* Tickets */}
                <div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h4 className="flex items-center gap-2 font-semibold text-gray-900">
                      <Ticket className="h-5 w-5" />
                      Տոմսեր ({activeWindow.scannedData.data.tickets.length})
                    </h4>
                    <div className="flex flex-wrap items-center gap-3">
                      {(() => {
                        const tickets =
                          activeWindow.scannedData.data.tickets ?? [];
                        const usedCount = tickets.filter(
                          (t: any) => t.status === 'used'
                        ).length;
                        const paidCount = tickets.filter(
                          (t: any) => t.status === 'paid'
                        ).length;
                        const total = tickets.length;
                        const entryLocked = orderNeedsQrScan(tickets);
                        return (
                          <>
                            <div className="flex items-center gap-3 text-sm text-gray-600">
                              <span className="flex items-center gap-1">
                                <CheckCircle className="h-4 w-4 text-green-600" />
                                Մուտք գործած:{' '}
                                <span className="font-semibold text-green-600">
                                  {usedCount}
                                </span>
                              </span>
                              <span className="flex items-center gap-1">
                                <XCircle className="h-4 w-4 text-gray-400" />
                                Չի մուտք գործել:{' '}
                                <span className="font-semibold text-gray-600">
                                  {total - usedCount}
                                </span>
                              </span>
                            </div>
                            {paidCount > 0 && (
                              <button
                                type="button"
                                disabled={
                                  activeWindow.isMarking || entryLocked
                                }
                                onClick={() => {
                                  if (
                                    !requireProductsScannedOrPrompt(
                                      activeWindow.scannedData
                                    )
                                  ) {
                                    return;
                                  }
                                  void handleMarkAsUsed(activeWindow.id);
                                }}
                                className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-green-600 to-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:from-green-700 hover:to-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                                title={
                                  entryLocked
                                    ? 'Նախ սկանավորեք ապրանքների QR-ները'
                                    : `Նշել բոլոր ${paidCount} վճարված տոմսը որպես անցկացված`
                                }
                              >
                                {activeWindow.isMarking ? (
                                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                                ) : (
                                  <Check className="h-3.5 w-3.5" />
                                )}
                                Բոլորը անցկացված
                                {paidCount > 1 ? ` (${paidCount})` : ''}
                              </button>
                            )}
                          </>
                        );
                      })()}
                      {activeWindow.scannedData.data.tickets.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setTicketsFullscreenOpen(true)}
                          className="flex items-center gap-1.5 rounded-lg border border-purple-200 bg-purple-50 px-3 py-1.5 text-xs font-semibold text-purple-700 transition hover:bg-purple-100"
                          title="Բոլոր տոմսերը լրիվ էկրանով"
                        >
                          <Maximize2 className="h-3.5 w-3.5" />
                          Լրիվ էկրան
                        </button>
                      )}
                    </div>
                  </div>
                  {orderNeedsQrScan(
                    activeWindow.scannedData.data.tickets ?? []
                  ) && (
                    <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                      Տոմսերի մուտքը կողպված է, մինչև ապրանքների QR-ները
                      սկանավորվեն։
                    </div>
                  )}
                  <div className="grid max-h-[min(24rem,52vh)] grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3 lg:grid-cols-4">
                    {activeWindow.scannedData.data.tickets.map(
                      (ticket: any) => (
                        <TicketCard
                          key={ticket.id}
                          ticket={ticket}
                          formatDate={formatDate}
                          formatTime={formatTime}
                          getStatusBadge={getStatusBadge}
                          getSeatTypeLabel={getSeatTypeLabel}
                          onCheckedChange={async (ticketId, checked) =>
                            handleTicketEntryChange(Number(ticketId), checked)
                          }
                          isChecked={ticket.status === 'used'}
                          entryMode
                          hideProducts
                          compact
                          entryLocked={orderNeedsQrScan(
                            activeWindow.scannedData.data.tickets ?? []
                          )}
                          onEntryLockedClick={() => {
                            void requireProductsScannedOrPrompt(
                              activeWindow.scannedData
                            );
                          }}
                          onCancelTicket={handleCancelTicket}
                          isCancelling={
                            cancellingTicketId === Number(ticket.id)
                          }
                        />
                      )
                    )}
                  </div>
                </div>

                {/* Պատվերի բոլոր ապրանքները՝ մեկ տեղում */}
                {(() => {
                  const tickets = activeWindow.scannedData.data.tickets ?? [];
                  const productLines = collectOrderProductLines(tickets);
                  const needsScan = orderNeedsQrScan(tickets);
                  const progress = orderQrScanProgress(tickets);
                  const addTarget = tickets.find(
                    (t: any) =>
                      t.status === 'paid' ||
                      t.status === 'reserved' ||
                      t.status === 'awaiting_payment'
                  );

                  if (productLines.length === 0 && !addTarget) return null;

                  return (
                    <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-3">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="flex items-center gap-2 font-semibold text-gray-900">
                            <ShoppingCart className="h-5 w-5 text-purple-600" />
                            Պատվերի ապրանքներ
                            {productLines.length > 0 && (
                              <span className="text-sm font-normal text-gray-500">
                                ({productLines.length})
                              </span>
                            )}
                          </h4>
                          {needsScan && (
                            <p className="mt-1 text-xs font-semibold text-amber-800">
                              Պարտադիր՝ նախ սկանավորեք QR-ները, հետո անցկացրեք
                              տոմսերը
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {needsScan && (
                            <button
                              type="button"
                              onClick={openOrderProductsScan}
                              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-purple-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-purple-700"
                            >
                              <ScanLine className="h-4 w-4" />
                              Սկանավորել ({progress.done}/{progress.total})
                            </button>
                          )}
                          {!needsScan && progress.total > 0 && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-600">
                              <Check className="h-3.5 w-3.5" />
                              QR պատրաստ · կարող եք անցկացնել
                            </span>
                          )}
                          {addTarget && (
                            <button
                              type="button"
                              onClick={() =>
                                openProductModal(
                                  Number(addTarget.id),
                                  addTarget.status
                                )
                              }
                              className="inline-flex min-h-10 items-center gap-1 text-xs font-medium text-purple-600 hover:text-purple-800"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Ավելացնել
                            </button>
                          )}
                        </div>
                      </div>

                      {productLines.length > 0 ? (
                        <div className="max-h-36 space-y-1.5 overflow-y-auto">
                          {productLines.map((item) => {
                            const canRemove =
                              item.ticketStatus === 'reserved' ||
                              item.ticketStatus === 'awaiting_payment';
                            return (
                              <div
                                key={item.id}
                                className="flex items-center justify-between gap-2 rounded-lg bg-gray-50 px-3 py-2.5 text-sm"
                              >
                                <div className="min-w-0">
                                  <p className="truncate font-medium text-gray-900">
                                    {item.product.name} x{item.quantity}
                                    {isQuantityOnlyProduct(
                                      item.product?.category ?? ''
                                    ) && (
                                      <span className="ml-1 text-[10px] text-gray-400">
                                        (առանց QR)
                                      </span>
                                    )}
                                  </p>
                                  {item.seatLabel && (
                                    <p className="text-xs text-gray-500">
                                      Աթոռ {item.seatLabel}
                                    </p>
                                  )}
                                </div>
                                <div className="flex shrink-0 items-center gap-2">
                                  {canRemove && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleRemoveOrderItem(
                                          item,
                                          item.ticketId
                                        )
                                      }
                                      disabled={
                                        removingOrderItemId === item.id
                                      }
                                      className="rounded-md p-1 text-red-500 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                                      title="Հեռացնել պատվերից"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                  <span className="font-medium text-gray-700">
                                    {formatPrice(
                                      (item.price ?? 0) * item.quantity
                                    )}{' '}
                                    ֏
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-sm text-gray-400">Ապրանքներ չկան</p>
                      )}
                    </div>
                  );
                })()}

                {/* Դրամարկղ-վճարում՝ չվճարված ամրագրման համար */}
                {(() => {
                  const reserved = activeWindow.scannedData.data.tickets.filter(
                    (t: any) =>
                      t.status === 'reserved' ||
                      t.status === 'awaiting_payment'
                  );
                  if (reserved.length === 0) return null;
                  const ticketsTotal = reserved.reduce(
                    (sum: number, t: any) => sum + (t.price || 0),
                    0
                  );
                  // Միայն ամրագրված տոմսերի ապրանքները (վճարվածներինը արդեն վճարված են)
                  const productsTotal = reserved.reduce(
                    (sum: number, t: any) =>
                      sum +
                      (t.orderItems?.reduce(
                        (s: number, item: any) =>
                          s + item.price * item.quantity,
                        0
                      ) || 0),
                    0
                  );
                  const grandTotal = ticketsTotal + productsTotal;
                  const bonusPoints = Math.max(
                    0,
                    Math.round(
                      Number(
                        activeWindow.scannedData.data.user?.bonusPoints
                      ) || 0
                    )
                  );
                  const bonusApplied = Math.min(
                    payBonusPoints,
                    bonusPoints,
                    grandTotal
                  );
                  const payableTotal = Math.max(0, grandTotal - bonusApplied);
                  return (
                    <div className="rounded-xl border-2 border-amber-200 bg-amber-50/60 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="font-semibold text-gray-900 flex items-center gap-2">
                          <Banknote className="w-5 h-5 text-amber-600" />
                          Վճարում դրամարկղում
                        </h4>
                        <span className="text-lg font-bold text-amber-700">
                          {payableTotal.toLocaleString('hy-AM')} ֏
                        </span>
                      </div>
                      <p className="text-xs text-gray-500">
                        {reserved.length} չվճարված տոմս
                        {productsTotal > 0 ? ' + ապրանքներ' : ''}
                        {bonusApplied > 0
                          ? ` · բոնուս −${bonusApplied.toLocaleString('hy-AM')} ֏`
                          : ''}
                        {bonusApplied > 0
                          ? ` · ընդամենը ${grandTotal.toLocaleString('hy-AM')} ֏`
                          : ''}
                      </p>
                      <ScannerCustomerBonus
                        user={activeWindow.scannedData.data.user}
                        payableTotal={grandTotal}
                        bonusToUse={payBonusPoints}
                        onBonusToUseChange={setPayBonusPoints}
                        disabled={isPaying}
                        spendOnly
                      />
                      <PaymentPanel
                        total={payableTotal}
                        method={payMethod}
                        setMethod={setPayMethod}
                        cashReceived={payCash}
                        setCashReceived={setPayCash}
                        accent="amber"
                        disabled={isPaying}
                      />
                      {payError && (
                        <p className="text-sm text-red-600">{payError}</p>
                      )}
                      <button
                        onClick={() =>
                          handlePayReservation(
                            activeWindow.id,
                            payableTotal,
                            bonusApplied
                          )
                        }
                        disabled={isPaying}
                        className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-lg font-semibold hover:from-amber-600 hover:to-orange-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
                      >
                        {isPaying ? (
                          <>
                            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                            Մշակվում է...
                          </>
                        ) : (
                          <>
                            <Banknote className="w-5 h-5" />
                            Ստանալ վճարումը (
                            {payableTotal.toLocaleString('hy-AM')} ֏)
                          </>
                        )}
                      </button>
                    </div>
                  );
                })()}

                {/* Ամեն տոմս մուտք է գործում առանձին՝ քարտի վրայի նշման միջոցով */}
              </div>
            ) : (
              <div className="space-y-3">
                {/* Movie Info */}
                {activeWindow.scannedData.data.screening?.movie && (
                  <div className="rounded-lg border border-gray-200 p-3">
                    <div className="flex items-start gap-3">
                      {activeWindow.scannedData.data.screening.movie.image && (
                        <Image
                          src={
                            activeWindow.scannedData.data.screening.movie.image
                          }
                          alt={
                            activeWindow.scannedData.data.screening.movie.title
                          }
                          width={56}
                          height={84}
                          className="rounded-lg object-cover"
                        />
                      )}
                      <div className="flex-1">
                        <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                          <Film className="w-4 h-4 text-purple-600" />
                          {activeWindow.scannedData.data.screening.movie.title}
                          {activeWindow.scannedData.data.screening.movie
                            .duration && (
                            <span className="text-xs text-gray-500 font-normal">
                              (
                              {
                                activeWindow.scannedData.data.screening.movie
                                  .duration
                              }{' '}
                              րոպե)
                            </span>
                          )}
                        </h4>
                        <div className="text-sm text-gray-600 space-y-1.5">
                          <div className="flex items-center gap-2">
                            <Calendar className="w-4 h-4" />
                            {formatDate(
                              activeWindow.scannedData.data.screening.startTime
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <Clock className="w-4 h-4" />
                            {formatTime(
                              activeWindow.scannedData.data.screening.startTime
                            )}{' '}
                            -{' '}
                            {formatTime(
                              activeWindow.scannedData.data.screening.endTime
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <MapPin className="w-4 h-4" />
                            <span>
                              {activeWindow.scannedData.data.seat?.row}
                              {activeWindow.scannedData.data.seat?.number}
                              {activeWindow.scannedData.data.seat?.seatType &&
                                activeWindow.scannedData.data.seat.seatType !==
                                  'standard' && (
                                  <span className="ml-1 text-xs text-purple-600">
                                    (
                                    {getSeatTypeLabel(
                                      activeWindow.scannedData.data.seat
                                        .seatType
                                    )}
                                    )
                                  </span>
                                )}
                            </span>
                            <span className="text-gray-400">-</span>
                            <span>
                              {
                                activeWindow.scannedData.data.screening.hall
                                  ?.name
                              }
                            </span>
                            {activeWindow.scannedData.data.screening.hall
                              ?.capacity && (
                              <span className="text-xs text-gray-400">
                                (
                                {
                                  activeWindow.scannedData.data.screening.hall
                                    .capacity
                                }{' '}
                                տեղ)
                              </span>
                            )}
                          </div>
                          {activeWindow.scannedData.data.screening
                            .basePrice && (
                            <div className="flex items-center gap-2 text-xs text-gray-500 pt-1 border-t border-gray-100">
                              <span>
                                Հիմնական գին:{' '}
                                {activeWindow.scannedData.data.screening.basePrice.toLocaleString(
                                  'hy-AM'
                                )}{' '}
                                ֏
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Products + QR scan */}
                {(() => {
                  const ticketData = {
                    ...activeWindow.scannedData.data,
                    orderItems:
                      activeWindow.scannedData.data.orderItems ??
                      activeWindow.scannedData.data.order?.orderItems?.filter(
                        (item: { ticketId?: number | null }) =>
                          item.ticketId === activeWindow.scannedData.data.id ||
                          item.ticketId == null
                      ) ??
                      [],
                  };
                  const canAdd =
                    (ticketData.status === 'paid' ||
                      ticketData.status === 'reserved' ||
                      ticketData.status === 'awaiting_payment') &&
                    activeWindow.scannedData.type === 'ticket';
                  const needsScan = ticketNeedsQrScan(ticketData);
                  const progress = ticketQrScanProgress(ticketData);

                  if (ticketData.orderItems.length === 0 && !canAdd)
                    return null;

                  return (
                    <div className="p-4 border border-gray-200 rounded-lg">
                      <div className="flex items-center justify-between mb-3 gap-2">
                        <h4 className="font-semibold text-gray-900 flex items-center gap-2">
                          <ShoppingCart className="w-5 h-5 text-purple-600" />
                          Ապրանքներ
                        </h4>
                        <div className="flex items-center gap-2">
                          {needsScan && (
                            <button
                              type="button"
                              onClick={() => openScanModal(ticketData)}
                              className="flex items-center gap-1 rounded-lg bg-purple-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-purple-700"
                            >
                              <ScanLine className="h-3.5 w-3.5" />
                              Սկանավորել ({progress.done}/{progress.total})
                            </button>
                          )}
                          {canAdd && (
                            <button
                              type="button"
                              onClick={() =>
                                openProductModal(
                                  Number(ticketData.id),
                                  ticketData.status
                                )
                              }
                              className="flex items-center gap-1 text-sm font-medium text-purple-600 hover:text-purple-800"
                            >
                              <Plus className="w-4 h-4" />
                              Ավելացնել
                            </button>
                          )}
                        </div>
                      </div>
                      {ticketData.orderItems.length > 0 ? (
                        <div className="space-y-2">
                          {ticketData.orderItems.map((item: any) => {
                            const canRemove =
                              ticketData.status === 'reserved' ||
                              ticketData.status === 'awaiting_payment';

                            return (
                              <div
                                key={item.id}
                                className="flex items-center justify-between text-sm p-2 bg-gray-50 rounded gap-2"
                              >
                                <span className="text-gray-900 font-medium truncate">
                                  {item.product.name} x{item.quantity}
                                </span>
                                <div className="flex items-center gap-2 shrink-0">
                                  {canRemove && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleRemoveOrderItem(
                                          item,
                                          Number(ticketData.id)
                                        )
                                      }
                                      disabled={removingOrderItemId === item.id}
                                      className="rounded-md p-1 text-red-500 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                                      title="Հեռացնել պատվերից"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                  <span className="text-gray-700 font-medium">
                                    {(
                                      item.price * item.quantity
                                    ).toLocaleString('hy-AM')}{' '}
                                    ֏
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-sm text-gray-400">Ապրանքներ չկան</p>
                      )}
                    </div>
                  );
                })()}

                {/* Չվճարված ամրագրում՝ ուղղորդում դեպի պատվերը */}
                {(activeWindow.scannedData.data.status === 'reserved' ||
                  activeWindow.scannedData.data.status ===
                    'awaiting_payment') &&
                  activeWindow.scannedData.data.order?.id && (
                    <button
                      onClick={() =>
                        handleScanSuccess(
                          activeWindow.id,
                          `ORDER-${activeWindow.scannedData.data.order.id}`
                        )
                      }
                      className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-lg font-semibold hover:from-amber-600 hover:to-orange-600 transition-all shadow-lg"
                    >
                      <Banknote className="w-5 h-5" />
                      Բացել պատվերը վճարման համար
                    </button>
                  )}

                {/* Action Button */}
                {activeWindow.scannedData.data.status === 'paid' && (
                  <>
                    {ticketNeedsQrScan(activeWindow.scannedData.data) ? (
                      <button
                        type="button"
                        onClick={() =>
                          openScanModal(activeWindow.scannedData.data)
                        }
                        className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-violet-600 text-white rounded-lg font-semibold hover:from-purple-700 hover:to-violet-700 transition-all shadow-lg"
                      >
                        <ScanLine className="w-5 h-5" />
                        Սկանավորել ապրանքները և մուտք
                      </button>
                    ) : (
                      <button
                        onClick={() => handleMarkAsUsed(activeWindow.id)}
                        disabled={activeWindow.isMarking}
                        className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-lg font-semibold hover:from-green-700 hover:to-emerald-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
                      >
                        {activeWindow.isMarking ? (
                          <>
                            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                            Նշվում է...
                          </>
                        ) : (
                          <>
                            <Check className="w-5 h-5" />
                            Մուտք
                          </>
                        )}
                      </button>
                    )}
                  </>
                )}

                {activeWindow.scannedData.data.status === 'used' && (
                  <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg flex items-center gap-3">
                    <CheckCircle className="w-5 h-5 text-blue-600" />
                    <p className="text-blue-700">Տոմսը արդեն օգտագործված է</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {scanModalTicket && (
        <TicketPreOrderScanModal
          ticket={scanModalTicket}
          isSubmitting={isCompletingEntry}
          error={entryError}
          mode={
            scanModalTicket._orderScan ||
            scanModalTicket.status === 'reserved' ||
            scanModalTicket.status === 'awaiting_payment'
              ? 'attach'
              : 'entry'
          }
          onClose={closeScanModal}
          lookupScan={(qrCode) =>
            scanModalTicket._orderScan && scanModalTicket._orderId
              ? lookupPreOrderProductQrForOrder(
                  Number(scanModalTicket._orderId),
                  qrCode
                )
              : lookupPreOrderProductQrForTicket(
                  Number(scanModalTicket.id),
                  qrCode
                )
          }
          onComplete={handleScanModalComplete}
        />
      )}

      {ticketsFullscreenOpen &&
        activeWindow?.scannedData?.data?.tickets &&
        activeWindow.scannedData.data.tickets.length > 0 && (
          <TicketsEntryFullscreen
            open={ticketsFullscreenOpen}
            onClose={() => setTicketsFullscreenOpen(false)}
            tickets={activeWindow.scannedData.data.tickets}
            formatTime={formatTime}
            getStatusBadge={getStatusBadge}
            getSeatTypeLabel={getSeatTypeLabel}
            onEntryChange={handleTicketEntryChange}
            onScanOrderProducts={openOrderProductsScan}
            isMarkingAll={activeWindow.isMarking}
            onMarkAllAsUsed={() => {
              if (
                !requireProductsScannedOrPrompt(activeWindow.scannedData)
              ) {
                return;
              }
              void handleMarkAsUsed(activeWindow.id);
            }}
          />
        )}

      {productModalTicketId !== null && (
        <ProductScanSaleModal
          products={scannerProducts}
          mode={productModalStatus === 'paid' ? 'ticket-paid' : 'ticket-unpaid'}
          isSubmitting={isAddingProducts}
          error={productError}
          lookupUnit={lookupSaleProductByQr}
          onClose={closeProductModal}
          onSubmit={handleSubmitScannerProducts}
          title="Մուտքի կետ՝ ապրանքներ"
          subtitle={
            productModalTicket
              ? `Տեղ ${productModalTicket.seat?.row ?? ''}${productModalTicket.seat?.number ?? ''} — ավելանում է պատվերին`
              : 'Մուտքի կետ'
          }
        />
      )}

      {customerTicketsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-5 border-b border-gray-200">
              <div>
                <h3 className="text-lg font-bold text-gray-900">
                  Հաճախորդի բոլոր տոմսերը
                </h3>
                {customerPayContext?.targetOrderId && (
                  <p className="text-sm text-gray-500 mt-1">
                    Ընտրեք չվճարված տոմսերը՝ ավելացնելու պատվեր #
                    {customerPayContext.targetOrderId}-ին և վճարել միասին
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={closeCustomerTicketsModal}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                aria-label="Փակել"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {customerTicketsLoading ? (
                <div className="flex items-center justify-center py-12 text-gray-500">
                  <div className="w-8 h-8 border-2 border-purple-600 border-t-transparent rounded-full animate-spin" />
                </div>
              ) : customerTicketsError && customerTickets.length === 0 ? (
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                  {customerTicketsError}
                </div>
              ) : customerTickets.length === 0 ? (
                <p className="text-center py-12 text-gray-500">
                  Ակտիվ տոմսեր չկան
                </p>
              ) : (
                <div className="space-y-3">
                  {customerTickets.map((ticket) => {
                    const badge = getStatusBadge(ticket.status);
                    const isSelected = selectedMergeTicketIds.has(ticket.id);
                    return (
                      <label
                        key={ticket.id}
                        className={`flex items-start gap-3 p-4 rounded-lg border transition-colors ${
                          ticket.canAdd
                            ? isSelected
                              ? 'border-purple-400 bg-purple-50 cursor-pointer'
                              : 'border-gray-200 hover:border-purple-200 cursor-pointer'
                            : ticket.inTargetOrder
                              ? 'border-purple-200 bg-purple-50/50'
                              : 'border-gray-100 bg-gray-50'
                        }`}
                      >
                        {ticket.canAdd ? (
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleMergeTicket(ticket.id)}
                            className="mt-1 h-4 w-4 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                          />
                        ) : (
                          <span className="mt-1 w-4" />
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <span className="font-medium text-gray-900">
                              {ticket.movieTitle}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-xs font-medium ${badge.color}`}
                            >
                              {badge.label}
                            </span>
                            {ticket.inTargetOrder && (
                              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                                Այս պատվերում
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600">
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5" />
                              {formatDate(ticket.startTime)}{' '}
                              {formatTime(ticket.startTime)}
                            </span>
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5" />
                              Աթոռ {ticket.seatLabel}
                            </span>
                            {ticket.orderId != null && (
                              <span>Պատվեր #{ticket.orderId}</span>
                            )}
                          </div>
                          <div className="mt-2 text-sm font-medium text-gray-900">
                            {(ticket.price + ticket.productsTotal).toLocaleString(
                              'hy-AM'
                            )}{' '}
                            ֏
                            {ticket.productsTotal > 0 && (
                              <span className="text-gray-500 font-normal ml-1">
                                (տոմս {ticket.price.toLocaleString('hy-AM')} +
                                ապրանքներ{' '}
                                {ticket.productsTotal.toLocaleString('hy-AM')})
                              </span>
                            )}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="p-5 border-t border-gray-200 space-y-3">
              {customerTicketsError && customerTickets.length > 0 && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                  {customerTicketsError}
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm text-gray-600">
                  {selectedMergeTicketIds.size > 0 ? (
                    <>
                      Ընտրված՝ {selectedMergeTicketIds.size} տոմս,{' '}
                      <span className="font-semibold text-gray-900">
                        {selectedMergeTotal.toLocaleString('hy-AM')} ֏
                      </span>
                    </>
                  ) : customerPayContext?.targetOrderId ? (
                    'Նշեք տոմսերը, որոնք ավելացնել եք այս պատվերին'
                  ) : (
                    'Միասին վճարման համար բացեք պատվերի QR կոդը'
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={closeCustomerTicketsModal}
                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    Փակել
                  </button>
                  {customerPayContext?.targetOrderId && (
                    <button
                      type="button"
                      onClick={() => void handleMergeTicketsIntoOrder()}
                      disabled={
                        isMergingTickets || selectedMergeTicketIds.size === 0
                      }
                      className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-purple-600 rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isMergingTickets ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          Ավելացվում է...
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4" />
                          Ավելացնել պատվերին
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {productError && productModalTicketId !== null && (
        <div className="fixed bottom-4 left-1/2 z-[60] -translate-x-1/2 rounded-lg bg-red-600 px-4 py-2 text-sm text-white shadow-lg">
          {productError}
        </div>
      )}
    </div>
  );
}
