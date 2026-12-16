'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { createNotification } from '@/lib/notifications';
import { GOCINEMA_LEGAL } from '@/lib/gocinema-legal';
import { isMailConfigured, sendMail } from '@/lib/mailer';
export type PackageLeadPackageId =
  | 'birthday'
  | 'private-party'
  | 'corporate'
  | 'vip-date'
  | 'other';

export type CallWindow = 'any' | 'morning' | 'afternoon' | 'evening';

export interface PackageCallbackInput {
  name: string;
  phone: string;
  packageId: PackageLeadPackageId;
  preferredDate?: string;
  guests?: string;
  callWindow?: CallWindow;
  note?: string;
  userId?: number | null;
}

const CALL_WINDOW_LABEL: Record<CallWindow, string> = {
  any: 'Ցանկացած ժամ',
  morning: 'Առավոտ (10:00–13:00)',
  afternoon: 'Ցերեկ (13:00–18:00)',
  evening: 'Երեկո (18:00–22:00)',
};

const PACKAGE_TITLES: Record<PackageLeadPackageId, string> = {
  birthday: 'Ծննդյան Փաթեթ',
  'private-party': 'Փակ Կինոդիտում',
  corporate: 'Կորպորատիվ և Պրեզենտացիոն Փաթեթ',
  'vip-date': 'Ռոմանտիկ Ժամադրություն',
  other: 'Այլ / չեմ որոշել',
};

function packageTitle(id: PackageLeadPackageId): string {
  return PACKAGE_TITLES[id] ?? id;
}

function normalizePhone(raw: string): string {
  return raw.replace(/[^\d+]/g, '').trim();
}

function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15;
}

export async function requestPackageCallback(input: PackageCallbackInput) {
  try {
    const name = input.name?.trim() ?? '';
    const phone = normalizePhone(input.phone ?? '');
    const packageId = input.packageId;
    const preferredDate = input.preferredDate?.trim() || '';
    const guests = input.guests?.trim() || '';
    const callWindow: CallWindow = input.callWindow || 'any';
    const note = input.note?.trim() || '';

    if (!name || name.length < 2) {
      return { success: false as const, error: 'Խնդրում ենք մուտքագրել անունը' };
    }
    if (!phone || !isValidPhone(phone)) {
      return {
        success: false as const,
        error: 'Խնդրում ենք մուտքագրել վավեր հեռախոսահամար',
      };
    }
    if (
      !['birthday', 'private-party', 'corporate', 'vip-date', 'other'].includes(
        packageId
      )
    ) {
      return { success: false as const, error: 'Ընտրեք փաթեթը' };
    }

    const pkgTitle = packageTitle(packageId);
    const subject = `Պատվիրել զանգ — ${pkgTitle}`;

    const messageLines = [
      'Հայտի տեսակ՝ Պատվիրել զանգ (փաթեթներ)',
      `Փաթեթ՝ ${pkgTitle}`,
      `Հեռախոս՝ ${phone}`,
      `Զանգի նախընտրելի ժամ՝ ${CALL_WINDOW_LABEL[callWindow]}`,
      preferredDate ? `Նախընտրելի ամսաթիվ՝ ${preferredDate}` : null,
      guests ? `Հյուրերի քանակ՝ ${guests}` : null,
      note ? `Նշում՝ ${note}` : null,
    ].filter(Boolean);

    const message = messageLines.join('\n');

    const contact = await prisma.contact.create({
      data: {
        name,
        email: null,
        phone,
        subject,
        message,
        userId: input.userId || null,
        status: 'new',
      },
    });

    await createNotification({
      type: 'contact',
      title: 'Փաթեթ — պատվիրել զանգ',
      message: `${name} · ${phone} · ${pkgTitle}`,
      link: '/admin/contacts',
    });

    if (isMailConfigured()) {
      try {
        const html = `
          <div style="font-family:Arial,sans-serif;line-height:1.5;color:#111">
            <h2 style="margin:0 0 12px">Նոր հայտ՝ պատվիրել զանգ</h2>
            <p><strong>Անուն՝</strong> ${escapeHtml(name)}</p>
            <p><strong>Հեռախոս՝</strong> ${escapeHtml(phone)}</p>
            <p><strong>Փաթեթ՝</strong> ${escapeHtml(pkgTitle)}</p>
            <p><strong>Զանգի ժամ՝</strong> ${escapeHtml(CALL_WINDOW_LABEL[callWindow])}</p>
            ${preferredDate ? `<p><strong>Ամսաթիվ՝</strong> ${escapeHtml(preferredDate)}</p>` : ''}
            ${guests ? `<p><strong>Հյուրեր՝</strong> ${escapeHtml(guests)}</p>` : ''}
            ${note ? `<p><strong>Նշում՝</strong> ${escapeHtml(note)}</p>` : ''}
            <p style="margin-top:16px;color:#666;font-size:13px">
              Գտնվում է ադմինում՝ Կոնտակտներ (#${contact.id})
            </p>
          </div>
        `;
        await sendMail({
          to: [GOCINEMA_LEGAL.email],
          subject: `[GoCinema] ${subject}`,
          html,
          text: messageLines.join('\n'),
        });
      } catch (mailErr) {
        console.error('[Package Callback] mail failed:', mailErr);
      }
    }

    revalidatePath('/admin/contacts');
    revalidatePath('/admin/notifications');

    return { success: true as const, contactId: contact.id };
  } catch (error: unknown) {
    console.error('[Package Callback] Error:', error);
    return {
      success: false as const,
      error: 'Հայտը ուղարկելիս սխալ է տեղի ունեցել։ Փորձեք նորից կամ զանգահարեք մեզ։',
    };
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
