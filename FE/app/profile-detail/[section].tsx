import { useMemo, useState } from "react";
import { Linking, Pressable, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import {
  Bell,
  Building2,
  Check,
  ChevronDown,
  CreditCard,
  HelpCircle,
  Home,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  SlidersHorizontal,
  WalletCards,
} from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import { Header } from "@/components/Header";
import { LuxuryButton } from "@/components/LuxuryButton";
import { Screen } from "@/components/Screen";
import { whatsappDeepLink } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { TranslationKey } from "@/i18n";
import { colors } from "@/theme/colors";
import { radius, shadows, spacing } from "@/theme/layout";
import { bodyFont, displayFont, rowDirection, textAlign, writingDirection } from "@/theme/typography";

const profileSections = [
  "preferences",
  "savedAddresses",
  "paymentMethods",
  "notifications",
  "help",
  "settings",
] as const;

type ProfileSection = (typeof profileSections)[number];
type Option = { id: string; labelKey: TranslationKey };
type AddressEntry = {
  id: string;
  icon: LucideIcon;
  typeKey: TranslationKey;
  labelKey: TranslationKey;
  detailKey: TranslationKey;
};
type PaymentEntry = { id: string; labelKey: TranslationKey; detail: string };

const sectionTitleKeys: Record<ProfileSection, TranslationKey> = {
  preferences: "profileDetail.preferences.title",
  savedAddresses: "profileDetail.savedAddresses.title",
  paymentMethods: "profileDetail.paymentMethods.title",
  notifications: "profileDetail.notifications.title",
  help: "profileDetail.help.title",
  settings: "profileDetail.settings.title",
};

const sectionSubtitleKeys: Record<ProfileSection, TranslationKey> = {
  preferences: "profileDetail.preferences.subtitle",
  savedAddresses: "profileDetail.savedAddresses.subtitle",
  paymentMethods: "profileDetail.paymentMethods.subtitle",
  notifications: "profileDetail.notifications.subtitle",
  help: "profileDetail.help.subtitle",
  settings: "profileDetail.settings.subtitle",
};

const conciergeStyleOptions: Option[] = [
  { id: "quiet", labelKey: "profileDetail.preferences.quiet" },
  { id: "balanced", labelKey: "profileDetail.preferences.balanced" },
  { id: "proactive", labelKey: "profileDetail.preferences.proactive" },
];

const carOptions: Option[] = [
  { id: "luxurySuv", labelKey: "profileDetail.preferences.luxurySuv" },
  { id: "executiveSedan", labelKey: "profileDetail.preferences.executiveSedan" },
  { id: "supercar", labelKey: "profileDetail.preferences.supercar" },
];

const diningOptions: Option[] = [
  { id: "quietTable", labelKey: "profileDetail.preferences.quietTable" },
  { id: "familySeating", labelKey: "profileDetail.preferences.familySeating" },
  { id: "terrace", labelKey: "profileDetail.preferences.terrace" },
];

const travelOptions: Option[] = [
  { id: "windowSeat", labelKey: "profileDetail.preferences.windowSeat" },
  { id: "aisleSeat", labelKey: "profileDetail.preferences.aisleSeat" },
  { id: "vipMeetAssist", labelKey: "profileDetail.preferences.vipMeetAssist" },
];

const addressSeed = [
  {
    id: "home",
    icon: Home,
    typeKey: "profileDetail.savedAddresses.homeAddress",
    labelKey: "profileDetail.savedAddresses.pearlLabel",
    detailKey: "profileDetail.savedAddresses.pearlDetail",
  },
  {
    id: "office",
    icon: Building2,
    typeKey: "profileDetail.savedAddresses.officeAddress",
    labelKey: "profileDetail.savedAddresses.msheirebLabel",
    detailKey: "profileDetail.savedAddresses.msheirebDetail",
  },
] satisfies AddressEntry[];

const marinaAddress = {
  id: "marina",
  icon: MapPin,
  typeKey: "profileDetail.savedAddresses.marinaAddress",
  labelKey: "profileDetail.savedAddresses.lusailLabel",
  detailKey: "profileDetail.savedAddresses.lusailDetail",
} satisfies AddressEntry;

const paymentSeed = [
  { id: "visa", labelKey: "profileDetail.paymentMethods.visa", detail: "•••• 4821" },
  { id: "mastercard", labelKey: "profileDetail.paymentMethods.mastercard", detail: "•••• 9084" },
] satisfies PaymentEntry[];

const amexPayment = {
  id: "amex",
  labelKey: "profileDetail.paymentMethods.amex",
  detail: "•••• 1005",
} satisfies PaymentEntry;

function normalizeSection(value?: string): ProfileSection {
  return profileSections.includes(value as ProfileSection) ? (value as ProfileSection) : "preferences";
}

export default function ProfileDetailScreen() {
  const params = useLocalSearchParams<{ section?: string }>();
  const section = normalizeSection(params.section);
  const { t } = useI18n();

  return (
    <Screen contentStyle={styles.screenContent}>
      <Header back title={t(sectionTitleKeys[section])} subtitle={t(sectionSubtitleKeys[section])} />
      {section === "preferences" ? <PreferencesSection /> : null}
      {section === "savedAddresses" ? <SavedAddressesSection /> : null}
      {section === "paymentMethods" ? <PaymentMethodsSection /> : null}
      {section === "notifications" ? <NotificationsSection /> : null}
      {section === "help" ? <HelpSection /> : null}
      {section === "settings" ? <SettingsSection /> : null}
    </Screen>
  );
}

function PreferencesSection() {
  const { locale, t } = useI18n();
  const [conciergeStyle, setConciergeStyle] = useState("balanced");
  const [car, setCar] = useState("luxurySuv");
  const [dining, setDining] = useState("quietTable");
  const [travel, setTravel] = useState("vipMeetAssist");
  const [notes, setNotes] = useState("");
  const [saved, setSaved] = useState(false);

  return (
    <View style={styles.stack}>
      <View style={[styles.card, shadows.card]}>
        <View style={[styles.cardTitleRow, { flexDirection: rowDirection(locale) }]}>
          <View style={styles.iconBox}>
            <SlidersHorizontal size={21} color={colors.primaryBurgundy} strokeWidth={1.8} />
          </View>
          <View style={styles.cardTitleCopy}>
            <Text style={[styles.cardTitle, textStyle(locale, "semibold")]}>{t("profileDetail.preferences.conciergeStyle")}</Text>
            <Text style={[styles.cardBody, textStyle(locale)]}>{t("profileDetail.preferences.conciergeStyleBody")}</Text>
          </View>
        </View>
        <OptionPills options={conciergeStyleOptions} value={conciergeStyle} onChange={setConciergeStyle} />
      </View>

      <OptionCard titleKey="profileDetail.preferences.carPreference" options={carOptions} value={car} onChange={setCar} />
      <OptionCard titleKey="profileDetail.preferences.diningPreference" options={diningOptions} value={dining} onChange={setDining} />
      <OptionCard titleKey="profileDetail.preferences.travelPreference" options={travelOptions} value={travel} onChange={setTravel} />

      <View style={[styles.card, shadows.card]}>
        <Text style={[styles.cardTitle, textStyle(locale, "semibold")]}>{t("profileDetail.preferences.privateNotes")}</Text>
        <TextInput
          multiline
          value={notes}
          onChangeText={(value) => {
            setNotes(value);
            setSaved(false);
          }}
          placeholder={t("profileDetail.preferences.notesPlaceholder")}
          placeholderTextColor={colors.textMuted}
          style={[styles.notes, textStyle(locale)]}
        />
      </View>

      <LuxuryButton
        icon={saved ? Check : ShieldCheck}
        variant={saved ? "gold" : "primary"}
        onPress={() => setSaved(true)}
      >
        {saved ? t("profileDetail.preferences.saved") : t("profileDetail.preferences.savePreferences")}
      </LuxuryButton>
    </View>
  );
}

function SavedAddressesSection() {
  const { locale, t } = useI18n();
  const [addresses, setAddresses] = useState<AddressEntry[]>(addressSeed);
  const [selected, setSelected] = useState("home");
  const [message, setMessage] = useState("");
  const canAdd = !addresses.some((item) => item.id === marinaAddress.id);

  return (
    <View style={styles.stack}>
      <View style={[styles.card, shadows.card]}>
        <Text style={[styles.eyebrow, textStyle(locale, "semibold")]}>{t("profileDetail.savedAddresses.primaryAddress")}</Text>
        <View style={styles.innerStack}>
          {addresses.map((address) => (
            <SelectableRow
              key={address.id}
              icon={address.icon}
              title={t(address.labelKey)}
              subtitle={`${t(address.typeKey)} · ${t(address.detailKey)}`}
              selected={selected === address.id}
              onPress={() => setSelected(address.id)}
              actionLabel={selected === address.id ? t("common.default") : t("profileDetail.savedAddresses.setDefault")}
            />
          ))}
        </View>
      </View>

      <LuxuryButton
        variant={canAdd ? "secondary" : "gold"}
        icon={MapPin}
        onPress={() => {
          if (canAdd) {
            setAddresses((current) => [...current, marinaAddress]);
            setMessage(t("profileDetail.savedAddresses.addressAdded"));
          } else {
            setSelected(marinaAddress.id);
          }
        }}
      >
        {canAdd ? t("profileDetail.savedAddresses.addAddress") : t("common.selected")}
      </LuxuryButton>
      {message ? <Text style={[styles.feedback, textStyle(locale, "semibold")]}>{message}</Text> : null}
    </View>
  );
}

function PaymentMethodsSection() {
  const { locale, t } = useI18n();
  const [payments, setPayments] = useState<PaymentEntry[]>(paymentSeed);
  const [selected, setSelected] = useState("visa");
  const [message, setMessage] = useState("");
  const canAdd = !payments.some((item) => item.id === amexPayment.id);

  return (
    <View style={styles.stack}>
      <View style={[styles.walletCard, shadows.cta]}>
        <View style={[styles.cardTitleRow, { flexDirection: rowDirection(locale) }]}>
          <View style={styles.walletIcon}>
            <WalletCards size={23} color={colors.premiumNavy} strokeWidth={1.8} />
          </View>
          <View style={styles.cardTitleCopy}>
            <Text style={[styles.walletLabel, textStyle(locale, "semibold")]}>{t("profileDetail.paymentMethods.walletBalance")}</Text>
            <Text style={[styles.walletAmount, { fontFamily: displayFont(locale), textAlign: textAlign(locale) }]}>
              {t("profileDetail.paymentMethods.walletAmount")}
            </Text>
          </View>
        </View>
        <Text style={[styles.walletBody, textStyle(locale)]}>{t("profileDetail.paymentMethods.walletBody")}</Text>
      </View>

      <View style={[styles.card, shadows.card]}>
        <Text style={[styles.eyebrow, textStyle(locale, "semibold")]}>{t("profileDetail.paymentMethods.defaultPayment")}</Text>
        <View style={styles.innerStack}>
          {payments.map((payment) => (
            <SelectableRow
              key={payment.id}
              icon={CreditCard}
              title={t(payment.labelKey)}
              subtitle={payment.detail}
              selected={selected === payment.id}
              onPress={() => setSelected(payment.id)}
              actionLabel={selected === payment.id ? t("common.default") : t("profileDetail.paymentMethods.setDefault")}
            />
          ))}
        </View>
      </View>

      <Text style={[styles.helperText, textStyle(locale)]}>{t("profileDetail.paymentMethods.billingSecure")}</Text>
      <LuxuryButton
        variant={canAdd ? "secondary" : "gold"}
        icon={CreditCard}
        onPress={() => {
          if (canAdd) {
            setPayments((current) => [...current, amexPayment]);
            setMessage(t("profileDetail.paymentMethods.paymentAdded"));
          } else {
            setSelected(amexPayment.id);
          }
        }}
      >
        {canAdd ? t("profileDetail.paymentMethods.addPayment") : t("common.selected")}
      </LuxuryButton>
      {message ? <Text style={[styles.feedback, textStyle(locale, "semibold")]}>{message}</Text> : null}
    </View>
  );
}

function NotificationsSection() {
  const { t } = useI18n();
  const [values, setValues] = useState({
    whatsapp: true,
    booking: true,
    payment: true,
    vip: false,
    quietHours: true,
  });

  return (
    <View style={styles.stack}>
      <ToggleRow
        icon={MessageCircle}
        title={t("profileDetail.notifications.whatsapp")}
        body={t("profileDetail.notifications.whatsappBody")}
        value={values.whatsapp}
        onChange={() => setValues((current) => ({ ...current, whatsapp: !current.whatsapp }))}
      />
      <ToggleRow
        icon={Bell}
        title={t("profileDetail.notifications.booking")}
        body={t("profileDetail.notifications.bookingBody")}
        value={values.booking}
        onChange={() => setValues((current) => ({ ...current, booking: !current.booking }))}
      />
      <ToggleRow
        icon={CreditCard}
        title={t("profileDetail.notifications.payment")}
        body={t("profileDetail.notifications.paymentBody")}
        value={values.payment}
        onChange={() => setValues((current) => ({ ...current, payment: !current.payment }))}
      />
      <ToggleRow
        icon={ShieldCheck}
        title={t("profileDetail.notifications.vip")}
        body={t("profileDetail.notifications.vipBody")}
        value={values.vip}
        onChange={() => setValues((current) => ({ ...current, vip: !current.vip }))}
      />
      <ToggleRow
        icon={Lock}
        title={t("profileDetail.notifications.quietHours")}
        body={t("profileDetail.notifications.quietHoursBody")}
        value={values.quietHours}
        onChange={() => setValues((current) => ({ ...current, quietHours: !current.quietHours }))}
      />
    </View>
  );
}

function HelpSection() {
  const { locale, t } = useI18n();
  const [openFaq, setOpenFaq] = useState("faq1");
  const message = t("concierge.whatsappMessage");
  const faqs = useMemo(
    () => [
      { id: "faq1", titleKey: "profileDetail.help.faq1", bodyKey: "profileDetail.help.faq1Body" },
      { id: "faq2", titleKey: "profileDetail.help.faq2", bodyKey: "profileDetail.help.faq2Body" },
      { id: "faq3", titleKey: "profileDetail.help.faq3", bodyKey: "profileDetail.help.faq3Body" },
    ] satisfies Array<{ id: string; titleKey: TranslationKey; bodyKey: TranslationKey }>,
    [],
  );

  return (
    <View style={styles.stack}>
      <View style={[styles.card, shadows.card]}>
        <View style={[styles.cardTitleRow, { flexDirection: rowDirection(locale) }]}>
          <View style={styles.iconBox}>
            <HelpCircle size={22} color={colors.primaryBurgundy} strokeWidth={1.8} />
          </View>
          <View style={styles.cardTitleCopy}>
            <Text style={[styles.cardTitle, textStyle(locale, "semibold")]}>{t("profileDetail.help.conciergeLine")}</Text>
            <Text style={[styles.cardBody, textStyle(locale)]}>{t("profileDetail.help.conciergeLineBody")}</Text>
          </View>
        </View>
        <View style={[styles.actionGrid, { flexDirection: rowDirection(locale) }]}>
          <MiniAction icon={Phone} label={t("profileDetail.help.callUs")} onPress={() => Linking.openURL("tel:+97472072367")} />
          <MiniAction icon={MessageCircle} label={t("profileDetail.help.whatsappUs")} onPress={() => Linking.openURL(whatsappDeepLink(message))} />
          <MiniAction icon={Mail} label={t("profileDetail.help.emailUs")} onPress={() => Linking.openURL("mailto:concierge@qatarconcierge.qa")} />
        </View>
      </View>

      <Text style={[styles.sectionTitle, { fontFamily: displayFont(locale), textAlign: textAlign(locale) }]}>
        {t("profileDetail.help.faqTitle")}
      </Text>
      {faqs.map((faq) => (
        <Pressable
          key={faq.id}
          onPress={() => setOpenFaq((current) => (current === faq.id ? "" : faq.id))}
          style={({ pressed }) => [styles.faqCard, shadows.card, { opacity: pressed ? 0.78 : 1 }]}
        >
          <View style={[styles.faqTop, { flexDirection: rowDirection(locale) }]}>
            <Text style={[styles.cardTitle, textStyle(locale, "semibold")]}>{t(faq.titleKey)}</Text>
            <ChevronDown
              size={18}
              color={colors.primaryBurgundy}
              strokeWidth={1.8}
              style={{ transform: [{ rotate: openFaq === faq.id ? "180deg" : "0deg" }] }}
            />
          </View>
          {openFaq === faq.id ? <Text style={[styles.cardBody, textStyle(locale)]}>{t(faq.bodyKey)}</Text> : null}
        </Pressable>
      ))}
    </View>
  );
}

function SettingsSection() {
  const { locale, t } = useI18n();
  const [values, setValues] = useState({
    appLock: true,
    location: true,
    privacy: false,
  });
  const [signedOut, setSignedOut] = useState(false);

  return (
    <View style={styles.stack}>
      <Text style={[styles.sectionTitle, { fontFamily: displayFont(locale), textAlign: textAlign(locale) }]}>
        {t("profileDetail.settings.security")}
      </Text>
      <ToggleRow
        icon={Lock}
        title={t("profileDetail.settings.appLock")}
        body={t("profileDetail.settings.appLockBody")}
        value={values.appLock}
        onChange={() => setValues((current) => ({ ...current, appLock: !current.appLock }))}
      />
      <ToggleRow
        icon={MapPin}
        title={t("profileDetail.settings.location")}
        body={t("profileDetail.settings.locationBody")}
        value={values.location}
        onChange={() => setValues((current) => ({ ...current, location: !current.location }))}
      />
      <ToggleRow
        icon={ShieldCheck}
        title={t("profileDetail.settings.privacy")}
        body={t("profileDetail.settings.privacyBody")}
        value={values.privacy}
        onChange={() => setValues((current) => ({ ...current, privacy: !current.privacy }))}
      />
      <View style={[styles.versionRow, shadows.card, { flexDirection: rowDirection(locale) }]}>
        <Text style={[styles.cardTitle, textStyle(locale, "semibold")]}>{t("profileDetail.settings.version")}</Text>
        <Text style={[styles.versionValue, textStyle(locale)]}>{t("profileDetail.settings.versionValue")}</Text>
      </View>
      <LuxuryButton variant={signedOut ? "gold" : "secondary"} onPress={() => setSignedOut(true)}>
        {signedOut ? t("profileDetail.settings.signedOut") : t("profileDetail.settings.signOut")}
      </LuxuryButton>
    </View>
  );
}

function OptionCard({
  titleKey,
  options,
  value,
  onChange,
}: {
  titleKey: TranslationKey;
  options: Option[];
  value: string;
  onChange: (value: string) => void;
}) {
  const { locale, t } = useI18n();
  return (
    <View style={[styles.card, shadows.card]}>
      <Text style={[styles.cardTitle, textStyle(locale, "semibold")]}>{t(titleKey)}</Text>
      <OptionPills options={options} value={value} onChange={onChange} />
    </View>
  );
}

function OptionPills({
  options,
  value,
  onChange,
}: {
  options: Option[];
  value: string;
  onChange: (value: string) => void;
}) {
  const { locale, t } = useI18n();
  return (
    <View style={[styles.pills, { flexDirection: rowDirection(locale) }]}>
      {options.map((option) => {
        const selected = option.id === value;
        return (
          <Pressable
            key={option.id}
            onPress={() => onChange(option.id)}
            style={({ pressed }) => [styles.pill, selected && styles.pillActive, { opacity: pressed ? 0.78 : 1 }]}
          >
            <Text
              style={[
                styles.pillText,
                {
                  color: selected ? colors.surfaceWhite : colors.primaryBurgundy,
                  fontFamily: bodyFont(locale, "semibold"),
                },
              ]}
            >
              {t(option.labelKey)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function SelectableRow({
  icon: Icon,
  title,
  subtitle,
  selected,
  actionLabel,
  onPress,
}: {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  selected: boolean;
  actionLabel: string;
  onPress: () => void;
}) {
  const { locale } = useI18n();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.selectRow,
        selected && styles.selectRowActive,
        { flexDirection: rowDirection(locale), opacity: pressed ? 0.78 : 1 },
      ]}
    >
      <View style={[styles.iconBox, selected && styles.iconBoxActive]}>
        <Icon size={21} color={selected ? colors.primaryBurgundy : colors.goldPrimary} strokeWidth={1.8} />
      </View>
      <View style={styles.cardTitleCopy}>
        <Text style={[styles.cardTitle, textStyle(locale, "semibold")]}>{title}</Text>
        <Text style={[styles.cardBody, textStyle(locale)]}>{subtitle}</Text>
      </View>
      <View style={[styles.smallChip, selected && styles.smallChipActive]}>
        <Text style={[styles.smallChipText, { color: selected ? colors.surfaceWhite : colors.primaryBurgundy, fontFamily: bodyFont(locale, "semibold") }]}>
          {actionLabel}
        </Text>
      </View>
    </Pressable>
  );
}

function ToggleRow({
  icon: Icon,
  title,
  body,
  value,
  onChange,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  value: boolean;
  onChange: () => void;
}) {
  const { locale } = useI18n();
  return (
    <Pressable
      onPress={onChange}
      accessibilityRole="switch"
      accessibilityLabel={title}
      accessibilityHint={body}
      accessibilityState={{ checked: value }}
      style={({ pressed }) => [styles.toggleCard, shadows.card, { flexDirection: rowDirection(locale), opacity: pressed ? 0.78 : 1 }]}
    >
      <View style={[styles.iconBox, value && styles.iconBoxActive]}>
        <Icon size={21} color={value ? colors.primaryBurgundy : colors.goldPrimary} strokeWidth={1.8} />
      </View>
      <View style={styles.cardTitleCopy}>
        <Text style={[styles.cardTitle, textStyle(locale, "semibold")]}>{title}</Text>
        <Text style={[styles.cardBody, textStyle(locale)]}>{body}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.softCard, true: colors.primaryBurgundy }}
        thumbColor={colors.surfaceWhite}
        ios_backgroundColor={colors.softCard}
      />
    </Pressable>
  );
}

function MiniAction({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  const { locale } = useI18n();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.miniAction, { opacity: pressed ? 0.78 : 1 }]}>
      <Icon size={20} color={colors.primaryBurgundy} strokeWidth={1.8} />
      <Text style={[styles.miniActionText, { fontFamily: bodyFont(locale, "semibold") }]}>{label}</Text>
    </Pressable>
  );
}

function textStyle(locale: "en" | "ar", weight: "regular" | "medium" | "semibold" = "regular") {
  return {
    fontFamily: bodyFont(locale, weight),
    textAlign: textAlign(locale),
    writingDirection: writingDirection(locale),
  } as const;
}

const styles = StyleSheet.create({
  screenContent: {
    paddingBottom: 42,
  },
  stack: {
    marginTop: spacing.section,
    gap: 14,
  },
  innerStack: {
    gap: 10,
    marginTop: 12,
  },
  card: {
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: 16,
  },
  cardTitleRow: {
    alignItems: "center",
    gap: 12,
  },
  cardTitleCopy: {
    flex: 1,
    minWidth: 0,
  },
  cardTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    lineHeight: 22,
  },
  cardBody: {
    color: colors.textSecondary,
    fontSize: 13.25,
    lineHeight: 19,
    marginTop: 3,
  },
  eyebrow: {
    color: colors.goldPrimary,
    fontSize: 12,
    textTransform: "uppercase",
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 17,
    backgroundColor: colors.goldSoftBg,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBoxActive: {
    backgroundColor: colors.cupidSoft,
    borderWidth: 1,
    borderColor: colors.cupidBorder,
  },
  pills: {
    flexWrap: "wrap",
    gap: 8,
    marginTop: 14,
  },
  pill: {
    minHeight: 38,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#E8D7C6",
    backgroundColor: colors.surfaceWhite,
    alignItems: "center",
    justifyContent: "center",
  },
  pillActive: {
    backgroundColor: colors.primaryBurgundy,
    borderColor: colors.primaryBurgundy,
  },
  pillText: {
    fontSize: 12.5,
  },
  notes: {
    minHeight: 104,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.borderLight,
    backgroundColor: colors.warmSurface,
    color: colors.textPrimary,
    padding: 14,
    marginTop: 12,
    fontSize: 13.5,
    lineHeight: 20,
    textAlignVertical: "top",
  },
  selectRow: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.borderLight,
    backgroundColor: colors.warmSurface,
    padding: 12,
    gap: 10,
    alignItems: "center",
  },
  selectRowActive: {
    backgroundColor: colors.surfaceWhite,
    borderColor: colors.cupidBorder,
  },
  smallChip: {
    minHeight: 30,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.cupidSoft,
  },
  smallChipActive: {
    backgroundColor: colors.primaryBurgundy,
  },
  smallChipText: {
    fontSize: 11.5,
  },
  feedback: {
    color: colors.success,
    fontSize: 13,
    textAlign: "center",
  },
  walletCard: {
    borderRadius: radius.cardLarge,
    backgroundColor: colors.premiumNavy,
    padding: 18,
  },
  walletIcon: {
    width: 48,
    height: 48,
    borderRadius: 18,
    backgroundColor: colors.goldLight,
    alignItems: "center",
    justifyContent: "center",
  },
  walletLabel: {
    color: "rgba(255,255,255,0.78)",
    fontSize: 13,
  },
  walletAmount: {
    color: colors.surfaceWhite,
    fontSize: 28,
    marginTop: 2,
    letterSpacing: 0,
  },
  walletBody: {
    color: "rgba(255,255,255,0.74)",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 14,
  },
  helperText: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  toggleCard: {
    alignItems: "center",
    gap: 12,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.borderLight,
    backgroundColor: colors.surfaceWhite,
    padding: 14,
  },
  switchTrack: {
    width: 48,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: colors.softCard,
    padding: 3,
    justifyContent: "center",
  },
  switchTrackOn: {
    backgroundColor: colors.primaryBurgundy,
  },
  switchKnob: {
    width: 22,
    height: 22,
    borderRadius: 22,
    backgroundColor: colors.surfaceWhite,
    alignSelf: "flex-start",
  },
  switchKnobOn: {
    alignSelf: "flex-end",
  },
  actionGrid: {
    gap: 10,
    marginTop: 16,
  },
  miniAction: {
    flex: 1,
    minHeight: 74,
    borderRadius: 20,
    backgroundColor: colors.warmSurface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  miniActionText: {
    color: colors.primaryBurgundy,
    fontSize: 12.5,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 20,
    letterSpacing: 0,
    marginTop: 4,
  },
  faqCard: {
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: 15,
  },
  faqTop: {
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  versionRow: {
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: 16,
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  versionValue: {
    color: colors.textSecondary,
    fontSize: 13,
  },
});
