import { useCallback, useMemo, useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, Modal, PanResponder, KeyboardAvoidingView, Platform, StyleSheet, Alert } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import * as Icons from '../../assets';
import { spacing, radius, CURRENCY, formatMoney, getCategoryColor, numeric } from '../../assets/theme';
import { getBudget, setBudget, getSetting, setSetting, getCategories, getCategoryBudgets, setCategoryBudgets } from '../../src/db/queries';
import { useTheme } from '../../src/context/ThemeContext';
import { makeCommonStyles } from '../../src/styles/common';

const OPTIONS = [
  ['light', 'Light'],
  ['dark', 'Dark'],
];

const TEXT_SIZE_OPTIONS = [
  ['small', 'Small'],
  ['default', 'Default'],
  ['large', 'Large'],
];

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { mode, isDark, colors, fonts, textSize, type, setTheme, setTextSize } = useTheme();
  const styles = useMemo(() => makeStyles(colors, fonts, type), [colors, fonts, type]);
  const budgetPan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 8,
      onPanResponderRelease: (_, g) => {
        if (g.dy > 60) setModal(null);
      },
    })
  ).current;
  const [name, setName] = useState('');
  const [budget, setBudgetState] = useState(0);
  const [modal, setModal] = useState(null);
  const [draft, setDraft] = useState('');
  const [categories, setCategories] = useState([]);
  const [catDrafts, setCatDrafts] = useState({});

  useFocusEffect(
    useCallback(() => {
      getSetting(db, 'name').then((n) => setName(n || ''));
      getBudget(db).then(setBudgetState);
      getCategories(db).then(setCategories);
    }, [db])
  );

  const openModal = async (type) => {
    setDraft(type === 'name' ? name : budget > 0 ? String(budget) : '');
    if (type === 'budget') {
      const existing = await getCategoryBudgets(db);
      const nextDrafts = {};
      for (const c of categories) {
        nextDrafts[c.id] = existing[c.id] > 0 ? String(existing[c.id]) : '';
      }
      setCatDrafts(nextDrafts);
    }
    setModal(type);
  };

  const totalBudgetVal = Number(draft.replace(',', '.')) || 0;
  const catSum = categories.reduce((acc, c) => acc + (Number((catDrafts[c.id] || '').replace(',', '.')) || 0), 0);
  const hasCatBudgets = catSum > 0;
  const budgetMismatch = modal === 'budget' && hasCatBudgets && Math.abs(catSum - totalBudgetVal) > 0.01;

  const saveModal = async () => {
    if (modal === 'name') {
      const next = draft.trim();
      await setSetting(db, 'name', next);
      setName(next);
    } else if (modal === 'budget') {
      if (budgetMismatch) return;
      const next = totalBudgetVal > 0 ? totalBudgetVal : 0;
      await setBudget(db, next);
      await setCategoryBudgets(
        db,
        categories.map((c) => ({
          categoryId: c.id,
          amount: Number((catDrafts[c.id] || '').replace(',', '.')) || 0,
        }))
      );
      setBudgetState(next);
    }
    setModal(null);
  };

  const exportBackup = async () => {
    try {
      const [cats, exps, buds, sets] = await Promise.all([
        db.getAllAsync('SELECT * FROM categories'),
        db.getAllAsync('SELECT * FROM expenses'),
        db.getAllAsync('SELECT * FROM budgets'),
        db.getAllAsync('SELECT * FROM settings'),
      ]);
      const payload = JSON.stringify({
        version: 1,
        exportedAt: new Date().toISOString(),
        categories: cats,
        expenses: exps,
        budgets: buds,
        settings: sets,
      });
      const file = new File(Paths.cache, 'expense-backup.json');
      file.write(payload);
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/json',
        dialogTitle: 'Export backup',
      });
    } catch {
      Alert.alert('Export failed', 'Could not export backup.');
    }
  };

  const restoreBackup = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: 'application/json',
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.[0]?.uri) return;
      const raw = await new File(res.assets[0].uri).text();
      const data = JSON.parse(raw);
      if (
        !data ||
        !Array.isArray(data.categories) ||
        !Array.isArray(data.expenses) ||
        !Array.isArray(data.budgets) ||
        !Array.isArray(data.settings)
      ) {
        Alert.alert('Invalid backup', 'The selected file is not a valid backup.');
        return;
      }

      Alert.alert(
        'Restore backup?',
        `This backup has ${data.expenses.length} expense(s). Current data will be replaced. Receipt photos are not included.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Restore',
            style: 'destructive',
            onPress: async () => {
              try {
                await db.withTransactionAsync(async () => {
                  await db.execAsync('DELETE FROM expenses; DELETE FROM budgets; DELETE FROM categories; DELETE FROM settings;');
                  for (const c of data.categories) {
                    await db.runAsync(
                      'INSERT INTO categories (id, name, color, icon, parent_id) VALUES (?, ?, ?, ?, ?)',
                      [c.id, c.name, c.color ?? null, c.icon, c.parent_id ?? null]
                    );
                  }
                  for (const e of data.expenses) {
                    await db.runAsync(
                      'INSERT INTO expenses (id, amount, category_id, date, note, photo_uri, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
                      [e.id, e.amount, e.category_id, e.date, e.note ?? null, null, e.created_at ?? null]
                    );
                  }
                  for (const b of data.budgets) {
                    await db.runAsync(
                      'INSERT INTO budgets (id, category_id, amount) VALUES (?, ?, ?)',
                      [b.id, b.category_id ?? null, b.amount]
                    );
                  }
                  for (const s of data.settings) {
                    await db.runAsync(
                      'INSERT INTO settings (key, value) VALUES (?, ?)',
                      [s.key, s.value]
                    );
                  }
                });
                const [nextName, nextBudget, nextCats] = await Promise.all([
                  getSetting(db, 'name'),
                  getBudget(db),
                  getCategories(db),
                ]);
                setName(nextName || '');
                setBudgetState(nextBudget);
                setCategories(nextCats);
                const savedTheme = data.settings.find((s) => s.key === 'theme')?.value;
                if (savedTheme === 'light' || savedTheme === 'dark') await setTheme(savedTheme);
                const savedSize = data.settings.find((s) => s.key === 'textSize')?.value;
                await setTextSize(savedSize === 'small' || savedSize === 'large' ? savedSize : 'default');
                Alert.alert('Restored', 'Backup restored successfully.');
              } catch {
                Alert.alert('Restore failed', 'Could not restore backup. Your current data is unchanged.');
              }
            },
          },
        ]
      );
    } catch {
      Alert.alert('Invalid backup', 'Could not read the selected JSON file.');
    }
  };

  const resetData = () => {
    Alert.alert('Reset all data?', "This can't be undone. All expenses and your monthly budget will be deleted.", [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reset',
        style: 'destructive',
        onPress: async () => {
          const photos = await db.getAllAsync('SELECT photo_uri FROM expenses WHERE photo_uri IS NOT NULL');
          for (const p of photos) {
            try {
              new File(p.photo_uri).delete();
            } catch { }
          }
          await db.execAsync('DELETE FROM expenses; DELETE FROM budgets;');
          await setTextSize('default');
          setBudgetState(0);
        },
      },
    ]);
  };

  const showPrivacy = () => {
    Alert.alert(
      'Privacy Policy',
      'All your expenses, photos, budgets, and preferences are stored locally on your device. No data is collected or shared.'
    );
  };

  const initial = name ? name.trim()[0].toUpperCase() : 'S';

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Profile</Text>

        <Pressable style={styles.profileCard} onPress={() => openModal('name')} accessibilityRole="button" accessibilityLabel="Edit name">
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <Text style={styles.profileName}>{name || 'Tap to set name'}</Text>
          <Icons.Edit fill={colors.charcoal} width={20} height={20} />
        </Pressable>

        <Text style={styles.section}>Preferences</Text>
        <View style={styles.card}>
          <Pressable style={styles.row} onPress={() => openModal('budget')} accessibilityRole="button">
            <View style={styles.rowLeft}>
              <Icons.Wallet fill={colors.charcoal} width={20} height={20} />
              <Text style={styles.rowText}>Monthly budget</Text>
            </View>
            <View style={styles.rowRight}>
              <Text style={styles.rowValue}>{budget > 0 ? formatMoney(budget) : 'Not set'}</Text>
              <Icons.CaretRight fill={colors.textSecondary} width={18} height={18} />
            </View>
          </Pressable>
          <Pressable style={[styles.row, styles.rowBorder]} onPress={() => router.push('/categories')} accessibilityRole="button">
            <View style={styles.rowLeft}>
              <Icons.Categories fill={colors.charcoal} width={20} height={20} />
              <Text style={styles.rowText}>Manage categories</Text>
            </View>
            <Icons.CaretRight fill={colors.textSecondary} width={18} height={18} />
          </Pressable>
        </View>

        <Text style={styles.section}>Appearance</Text>
        <View style={styles.segment}>
          {OPTIONS.map(([value, label]) => {
            const selected = mode === value;
            return (
              <Pressable
                key={value}
                onPress={() => setTheme(value)}
                style={[styles.segBtn, selected && { backgroundColor: colors.charcoal }]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <Text style={[styles.segText, selected && { color: colors.onCharcoal }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.section}>Text size</Text>
        <View style={styles.segment}>
          {TEXT_SIZE_OPTIONS.map(([value, label]) => {
            const selected = textSize === value;
            return (
              <Pressable
                key={value}
                onPress={() => setTextSize(value)}
                style={[styles.segBtn, selected && { backgroundColor: colors.charcoal }]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <Text style={[styles.segText, selected && { color: colors.onCharcoal }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.section}>Backup</Text>
        <View style={styles.card}>
          <Pressable style={styles.row} onPress={exportBackup} accessibilityRole="button">
            <View style={styles.rowLeft}>
              <Icons.Wallet fill={colors.charcoal} width={20} height={20} />
              <Text style={styles.rowText}>Export backup</Text>
            </View>
            <Icons.CaretRight fill={colors.textSecondary} width={18} height={18} />
          </Pressable>
          <Pressable style={[styles.row, styles.rowBorder]} onPress={restoreBackup} accessibilityRole="button">
            <View style={styles.rowLeft}>
              <Icons.Categories fill={colors.charcoal} width={20} height={20} />
              <Text style={styles.rowText}>Restore backup</Text>
            </View>
            <Icons.CaretRight fill={colors.textSecondary} width={18} height={18} />
          </Pressable>
        </View>
        <Text style={styles.backupNote}>Receipt photos are not included in backups.</Text>

        <Text style={styles.section}>Data</Text>
        <Pressable style={styles.card} onPress={resetData} accessibilityRole="button">
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Icons.Delete fill={colors.expense} width={20} height={20} />
              <Text style={[styles.rowText, { color: colors.expense }]}>Reset all data</Text>
            </View>
            <Icons.CaretRight fill={colors.textSecondary} width={18} height={18} />
          </View>
        </Pressable>

        <Text style={styles.section}>About</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Icons.Info fill={colors.charcoal} width={20} height={20} />
              <Text style={styles.rowText}>Version</Text>
            </View>
            <Text style={styles.rowValue}>1.0.0</Text>
          </View>
          <Pressable style={[styles.row, styles.rowBorder]} onPress={showPrivacy} accessibilityRole="button">
            <View style={styles.rowLeft}>
              <Icons.Privacy fill={colors.charcoal} width={20} height={20} />
              <Text style={styles.rowText}>Privacy policy</Text>
            </View>
            <Icons.CaretRight fill={colors.textSecondary} width={18} height={18} />
          </Pressable>
        </View>
      </ScrollView>

      <Modal visible={modal === 'name'} transparent animationType="fade" onRequestClose={() => setModal(null)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit Name</Text>
            <TextInput
              style={styles.input}
              value={draft}
              onChangeText={setDraft}
              placeholder="Your name"
              placeholderTextColor={colors.textSecondary}
              autoFocus
            />
            <View style={styles.modalActions}>
              <Pressable style={styles.cancelBtn} onPress={() => setModal(null)}>
                <Text style={styles.rowText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.saveBtn} onPress={saveModal}>
                <Text style={styles.saveText}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={modal === 'budget'} transparent animationType="slide" onRequestClose={() => setModal(null)}>
        <KeyboardAvoidingView
          style={styles.sheetBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setModal(null)} />
          <View style={styles.budgetSheet}>
            <View style={styles.sheetTop} {...budgetPan.panHandlers}>
              <View style={styles.handle} />
              <View style={styles.sheetHeader}>
                <Text style={styles.modalTitle}>Monthly Budget</Text>
                <Pressable
                  onPress={() => setModal(null)}
                  style={styles.closeBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Close"
                >
                  <Icons.Close fill={colors.charcoal} width={22} height={22} />
                </Pressable>
              </View>
            </View>

            <ScrollView style={styles.budgetScroll} contentContainerStyle={styles.budgetScrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Text style={styles.section}>Total monthly budget</Text>
              <View style={styles.currencyInputWrap}>
                <Text style={styles.currencyPrefix}>{CURRENCY}</Text>
                <TextInput
                  style={styles.currencyInput}
                  value={draft}
                  onChangeText={setDraft}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={colors.textSecondary}
                  autoFocus
                />
              </View>

              <Text
                style={[
                  styles.summaryText,
                  catSum > totalBudgetVal && { color: colors.warning },
                ]}
              >
                {catSum > totalBudgetVal
                  ? `Over by ${formatMoney(catSum - totalBudgetVal)}`
                  : `Assigned ${formatMoney(catSum)} of ${formatMoney(totalBudgetVal)} · ${formatMoney(Math.max(0, totalBudgetVal - catSum))} unassigned`}
              </Text>

              <Text style={styles.section}>Category sub-budgets (optional)</Text>
              {categories.map((c) => {
                const Icon = Icons[c.icon] || Icons.Others;
                const catColor = getCategoryColor(c.color, isDark);
                return (
                  <View key={c.id} style={styles.catBudgetRow}>
                    <View style={[styles.catBadge, { backgroundColor: `${catColor}${isDark ? '29' : '20'}` }]}>
                      <Icon fill={catColor} width={20} height={20} />
                    </View>
                    <Text style={styles.catBudgetName} numberOfLines={2}>{c.name}</Text>
                    <View style={styles.catInputWrap}>
                      <Text style={styles.currencyPrefix}>{CURRENCY}</Text>
                      <TextInput
                        style={styles.catBudgetInput}
                        value={catDrafts[c.id] || ''}
                        onChangeText={(txt) => setCatDrafts((prev) => ({ ...prev, [c.id]: txt }))}
                        keyboardType="decimal-pad"
                        placeholder="0"
                        placeholderTextColor={colors.textSecondary}
                      />
                    </View>
                  </View>
                );
              })}
            </ScrollView>

            <View style={styles.sheetFooter}>
              <Pressable style={styles.cancelBtn} onPress={() => setModal(null)}>
                <Text style={styles.rowText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[
                  styles.budgetSaveBtn,
                  { backgroundColor: colors.tabActive },
                  budgetMismatch && { opacity: 0.4 },
                ]}
                disabled={budgetMismatch}
                onPress={saveModal}
              >
                <Text style={[styles.budgetSaveText, { color: isDark ? '#0F1318' : '#FFFFFF' }]}>Save</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const makeStyles = (colors, fonts, type) =>
  StyleSheet.create({
    ...makeCommonStyles(colors),
    content: {
      padding: spacing.md,
      gap: spacing.sm
    },
    title: {
      ...fonts.bold,
      fontSize: type.display,
      color: colors.textPrimary,
      marginBottom: spacing.xs,
    },
    profileCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: colors.surface,
      borderRadius: radius.card,
      padding: spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    avatar: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.fill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: {
      ...fonts.bold,
      fontSize: type.stat,
      color: colors.textPrimary,
    },
    profileName: {
      flex: 1,
      ...fonts.bold,
      fontSize: type.title,
      color: colors.textPrimary,
    },
    section: {
      ...fonts.semibold,
      fontSize: type.sm,
      color: colors.textSecondary,
      marginTop: spacing.xs,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: spacing.md,
    },
    rowBorder: {
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    rowLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    rowRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    rowText: {
      ...fonts.semibold,
      fontSize: type.body,
      color: colors.textPrimary,
    },
    rowValue: {
      ...fonts.semibold,
      fontSize: type.body,
      color: colors.textSecondary,
      ...numeric,
    },
    segment: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderRadius: radius.chip,
      padding: 4,
      borderWidth: 1,
      borderColor: colors.border,
    },
    segBtn: {
      flex: 1,
      paddingVertical: spacing.xs + 4,
      borderRadius: radius.chip,
      alignItems: 'center',
    },
    segText: {
      ...fonts.semibold,
      fontSize: type.sm,
      color: colors.textPrimary,
    },
    modalTitle: {
      ...fonts.bold,
      fontSize: type.stat,
      color: colors.textPrimary,
    },
    input: {
      ...fonts.regular,
      fontSize: type.body,
      color: colors.textPrimary,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.input,
      padding: spacing.md,
    },
    sheetBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      justifyContent: 'flex-end',
    },
    budgetSheet: {
      maxHeight: '90%',
      backgroundColor: colors.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      paddingTop: spacing.sm,
    },
    sheetTop: {
      paddingHorizontal: spacing.md,
      gap: spacing.xs,
    },
    handle: {
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.border,
      alignSelf: 'center',
    },
    sheetHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    closeBtn: {
      minWidth: 48,
      minHeight: 48,
      alignItems: 'center',
      justifyContent: 'center',
    },
    budgetScroll: {
      flexShrink: 1,
    },
    budgetScrollContent: {
      paddingHorizontal: spacing.md,
      paddingBottom: spacing.md,
      gap: spacing.sm,
    },
    currencyInputWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.input,
      paddingHorizontal: spacing.md,
    },
    currencyPrefix: {
      ...fonts.semibold,
      fontSize: type.body,
      color: colors.textSecondary,
      marginRight: spacing.xs,
    },
    currencyInput: {
      flex: 1,
      ...fonts.semibold,
      fontSize: type.body,
      color: colors.textPrimary,
      paddingVertical: spacing.md,
      ...numeric,
    },
    summaryText: {
      ...fonts.semibold,
      fontSize: type.sm,
      color: colors.textSecondary,
      ...numeric,
    },
    catBudgetRow: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 56,
      paddingVertical: spacing.xs,
      gap: spacing.sm,
    },
    catBadge: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },
    catBudgetName: {
      flex: 1,
      ...fonts.regular,
      fontSize: type.body,
      color: colors.textPrimary,
    },
    catInputWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      width: 112,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.input,
      paddingHorizontal: spacing.sm,
    },
    catBudgetInput: {
      flex: 1,
      ...fonts.semibold,
      fontSize: type.body,
      color: colors.textPrimary,
      paddingVertical: spacing.xs + 2,
      textAlign: 'right',
      ...numeric,
    },
    sheetFooter: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    budgetSaveBtn: {
      minHeight: 48,
      borderRadius: radius.input,
      paddingHorizontal: spacing.lg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    budgetSaveText: {
      ...fonts.semibold,
      fontSize: type.body,
    },
    backupNote: {
      ...fonts.regular,
      fontSize: type.xs,
      color: colors.textSecondary,
      marginTop: -spacing.xs + 2,
    },
    modalActions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: spacing.sm,
    },
    cancelBtn: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    saveBtn: {
      backgroundColor: colors.charcoal,
      borderRadius: radius.input,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
    },
    saveText: {
      ...fonts.semibold,
      color: colors.onCharcoal,
    },
  });
