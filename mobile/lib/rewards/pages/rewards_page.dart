import 'package:flutter/material.dart';
import '../../auth/data/services/auth_session.dart';
import '../data/reward_repository.dart';
import '../../dashboard/widgets/bottom_navigation.dart';

class RewardsPage extends StatefulWidget {
  const RewardsPage({super.key, this.onTabChanged, this.onBack});
  final VoidCallback? onBack;

  final ValueChanged<int>? onTabChanged;

  @override
  State<RewardsPage> createState() => _RewardsPageState();
}

class _RewardsPageState extends State<RewardsPage> {
  static const _ink = Color(0xFF26332D);
  final Set<int> _saving = {};
  late Future<List<Map<String, dynamic>>> _rewards =
      const RewardRepository().getRewards();
  late Future<Map<String, dynamic>> _stats =
      const RewardRepository().getStats();

  @override
  void initState() {
    super.initState();
    AuthSession.pointsRevision.addListener(_refreshPoints);
  }

  void _refreshPoints() {
    setState(() {
      _stats = const RewardRepository().getStats();
    });
  }

  @override
  void dispose() {
    AuthSession.pointsRevision.removeListener(_refreshPoints);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8FAF8),
      appBar: AppBar(
        leading: BackButton(onPressed: () {
          if (widget.onBack != null) {
            widget.onBack!();
            return;
          }
          if (Navigator.of(context).canPop()) {
            Navigator.of(context).pop();
          } else {
            widget.onTabChanged?.call(0);
          }
        }),
        title: const Text('Đổi thưởng'),
        backgroundColor: const Color(0xFFF8FAF8),
        foregroundColor: _ink,
        elevation: 0,
      ),
      body: FutureBuilder<List<Map<String, dynamic>>>(
        future: _rewards,
        builder: (context, snapshot) {
          if (snapshot.hasError) {
            return Center(child: Text(snapshot.error.toString()));
          }
          if (!snapshot.hasData) {
            return const Center(child: CircularProgressIndicator());
          }
          final rewards = snapshot.data!;
          return ListView(
            padding: const EdgeInsets.fromLTRB(20, 10, 20, 28),
            children: [
              const Text('Đổi thưởng',
                  style: TextStyle(color: _ink, fontWeight: FontWeight.w800)),
              const SizedBox(height: 10),
              FutureBuilder<Map<String, dynamic>>(
                future: _stats,
                builder: (_, snapshot) => Text(
                  'Số dư: ${snapshot.data?['points'] ?? '--'} RE-Points',
                  style: const TextStyle(
                      color: Color(0xFF4E7567),
                      fontSize: 12,
                      fontWeight: FontWeight.w800),
                ),
              ),
              const SizedBox(height: 22),
              const Text('Ưu đãi dành cho bạn',
                  style: TextStyle(color: _ink, fontWeight: FontWeight.w800)),
              const SizedBox(height: 10),
              if (rewards.isEmpty)
                const Text('Chưa có phần thưởng khả dụng.')
              else
                ...rewards.map((reward) => _RewardCard(
                      title: '${reward['title'] ?? 'Phần thưởng'}',
                      points:
                          '${reward['points_required'] ?? 0} RE-Points\n${reward['eligibility_reason'] ?? ''}',
                      action:
                          (num.tryParse('${reward['points_required']}') ?? 0) ==
                                  0
                              ? TextButton(
                                  onPressed: reward['can_claim'] == true &&
                                          reward['id'] is int &&
                                          !_saving.contains(reward['id'])
                                      ? () => _saveReward(reward['id'] as int)
                                      : null,
                                  child: Text(_saving.contains(reward['id'])
                                      ? 'Đang lưu…'
                                      : reward['can_use'] == true
                                          ? 'Đã lưu'
                                          : 'Lưu'),
                                )
                              : null,
                      icon: Icons.card_giftcard_outlined,
                      onTap: () => _showRewardDetails(reward),
                    )),
            ],
          );
        },
      ),
      bottomNavigationBar: widget.onTabChanged == null
          ? null
          : DashboardBottomNavigation(
              selectedIndex: 3, onChanged: _handleTabChanged),
    );
  }

  void _handleTabChanged(int index) {
    if (index == 3) return;
    Navigator.of(context).pop();
    widget.onTabChanged?.call(index);
  }

  Future<void> _saveReward(int id) async {
    if (_saving.contains(id)) return;
    setState(() => _saving.add(id));
    try {
      await const RewardRepository().redeemReward(id);
      if (!mounted) return;
      final refreshedRewards = const RewardRepository().getRewards();
      setState(() {
        _rewards = refreshedRewards;
      });
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Đã lưu voucher vào ví!')));
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text('$error')));
      }
    } finally {
      if (mounted) setState(() => _saving.remove(id));
    }
  }

  void _showRewardDetails(Map<String, dynamic> reward) {
    final title = '${reward['title'] ?? 'Phần thưởng'}';
    final id = reward['id'];
    final messenger = ScaffoldMessenger.of(context);
    showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Chi tiết phần thưởng'),
        content: Text('$title\n\n${reward['points_required'] ?? 0} RE-Points'),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(dialogContext),
              child: const Text('Đóng')),
          FilledButton(
            onPressed: id is int
                ? () async {
                    try {
                      await const RewardRepository().redeemReward(id);
                      if (dialogContext.mounted) {
                        Navigator.pop(dialogContext);
                        setState(() {
                          _rewards = const RewardRepository().getRewards();
                        });
                        messenger.showSnackBar(const SnackBar(
                            content: Text('Đổi thưởng thành công!')));
                      }
                    } catch (error) {
                      if (dialogContext.mounted) {
                        messenger.showSnackBar(
                            SnackBar(content: Text(error.toString())));
                      }
                    }
                  }
                : null,
            child: const Text('Đổi ngay'),
          ),
        ],
      ),
    );
  }
}

class _RewardCard extends StatelessWidget {
  const _RewardCard(
      {required this.title,
      required this.points,
      required this.icon,
      this.action,
      required this.onTap});

  final String title;
  final String points;
  final IconData icon;
  final Widget? action;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Card(
        margin: const EdgeInsets.only(bottom: 10),
        elevation: 0,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        child: ListTile(
          onTap: onTap,
          leading: CircleAvatar(
              backgroundColor: const Color(0xFFF3F4EF),
              child: Icon(icon, color: const Color(0xFF718078), size: 18)),
          title: Text(title,
              style:
                  const TextStyle(fontSize: 11, fontWeight: FontWeight.w700)),
          subtitle: Text(points,
              style: const TextStyle(
                  color: Color(0xFF4E7567),
                  fontSize: 9,
                  fontWeight: FontWeight.w700)),
          trailing: action ?? const Icon(Icons.chevron_right, size: 18),
        ),
      );
}
