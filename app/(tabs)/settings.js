import { useCallback, useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, Modal, StyleSheet, Alert } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { File } from 'expo-file-system';
import * as Icons from '../../assets';
import { spacing, radius, CURRENCY, formatMoney, numeric } from '../../assets/theme';
import { getBudget, setBudget, getSetting, setSetting, getCategories, getCategoryBudgets, setCategoryBudgets } from '../../src/db/queries';
import { useTheme } from '../../src/context/ThemeContext';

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
  const { mode, colors, fonts, textSize, type, setTheme, setTextSize } = useTheme();
  const styles = useMemo(() => makeStyles(colors, fonts, type), [colors, fonts, type]);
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

      <Modal visible={modal !== null} transparent animationType="fade" onRequestClose={() => setModal(null)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {modal === 'name' ? 'Edit Name' : `Monthly Budget (${CURRENCY})`}
            </Text>
            <TextInput
              style={styles.input}
              value={draft}
              onChangeText={setDraft}
              keyboardType={modal === 'budget' ? 'decimal-pad' : 'default'}
              placeholder={modal === 'name' ? 'Your name' : '0 (no limit)'}
              placeholderTextColor={colors.textSecondary}
              autoFocus
            />
            {modal === 'budget' && (
              <>
                <View style={styles.catBudgetHeader}>
                  <Text style={styles.section}>Category sub-budgets (optional)</Text>
                  <Text style={[styles.catSumText, budgetMismatch && { color: colors.expense }]}>
                    {formatMoney(catSum)} / {formatMoney(totalBudgetVal)}
                  </Text>
                </View>
                <ScrollView style={styles.catBudgetList} showsVerticalScrollIndicator={false}>
                  {categories.map((c) => (
                    <View key={c.id} style={styles.catBudgetRow}>
                      <Text style={styles.catBudgetName} numberOfLines={1}>{c.name}</Text>
                      <TextInput
                        style={styles.catBudgetInput}
                        value={catDrafts[c.id] || ''}
                        onChangeText={(txt) => setCatDrafts((prev) => ({ ...prev, [c.id]: txt }))}
                        keyboardType="decimal-pad"
                        placeholder="0"
                        placeholderTextColor={colors.textSecondary}
                      />
                    </View>
                  ))}
                </ScrollView>
                {budgetMismatch && (
                  <Text style={[styles.mismatchHint, { color: colors.expense }]}>
                    Category budgets must sum to {formatMoney(totalBudgetVal)}
                  </Text>
                )}
              </>
            )}
            <View style={styles.modalActions}>
              <Pressable style={styles.cancelBtn} onPress={() => setModal(null)}>
                <Text style={styles.rowText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.saveBtn, budgetMismatch && { opacity: 0.4 }]}
                disabled={budgetMismatch}
                onPress={saveModal}
              >
                <Text style={styles.saveText}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const makeStyles = (colors, fonts, type) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.md, gap: spacing.sm },
    title: { ...fonts.bold, fontSize: type.display, color: colors.textPrimary, marginBottom: spacing.xs },
    profileCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.surface, borderRadius: radius.card, padding: spacing.md, borderWidth: 1, borderColor: colors.border },
    avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' },
    avatarText: { ...fonts.bold, fontSize: type.stat, color: colors.textPrimary },
    profileName: { flex: 1, ...fonts.bold, fontSize: type.title, color: colors.textPrimary },
    section: { ...fonts.semibold, fontSize: type.sm, color: colors.textSecondary, marginTop: spacing.xs },
    card: { backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.md },
    rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
    rowLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    rowRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    rowText: { ...fonts.semibold, fontSize: type.body, color: colors.textPrimary },
    rowValue: { ...fonts.semibold, fontSize: type.body, color: colors.textSecondary, ...numeric },
    segment: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.chip, padding: 4, borderWidth: 1, borderColor: colors.border },
    segBtn: { flex: 1, paddingVertical: spacing.xs + 4, borderRadius: radius.chip, alignItems: 'center' },
    segText: { ...fonts.semibold, fontSize: type.sm, color: colors.textPrimary },
    modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: spacing.lg },
    modalCard: { backgroundColor: colors.surface, borderRadius: radius.card, padding: spacing.md, gap: spacing.md },
    modalTitle: { ...fonts.bold, fontSize: type.stat, color: colors.textPrimary },
    input: { ...fonts.regular, fontSize: type.body, color: colors.textPrimary, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, borderRadius: radius.input, padding: spacing.md },
    catBudgetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    catSumText: { ...fonts.semibold, fontSize: type.sm, color: colors.textSecondary, ...numeric },
    catBudgetList: { maxHeight: 230 },
    catBudgetRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.xs, gap: spacing.sm },
    catBudgetName: { flex: 1, ...fonts.regular, fontSize: type.body, color: colors.textPrimary },
    catBudgetInput: { width: 96, ...fonts.semibold, fontSize: type.body, color: colors.textPrimary, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, borderRadius: radius.input, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, textAlign: 'right', ...numeric },
    mismatchHint: { ...fonts.regular, fontSize: type.sm },
    modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
    cancelBtn: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
    saveBtn: { backgroundColor: colors.charcoal, borderRadius: radius.input, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
    saveText: { fontFamily: fonts.semibold, color: colors.onCharcoal },
  });
