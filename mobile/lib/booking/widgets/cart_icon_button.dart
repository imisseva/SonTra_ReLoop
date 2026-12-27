import 'package:flutter/material.dart';
import 'package:son_tra_trail_quest/booking/data/tour_cart_store.dart';
import 'package:son_tra_trail_quest/booking/pages/tour_cart_sheet.dart';

/// Opens the persistent tour cart modal sheet over the active screen.
Future<void> openTourCartSheet(BuildContext context) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (_) => const TourCartSheet(),
  );
}

/// Compact cart button with live item-count badge synced to [TourCartStore].
class CartIconButton extends StatefulWidget {
  const CartIconButton({
    super.key,
    this.compact = false,
    this.store,
    this.onPressed,
  });

  final bool compact;
  final TourCartStore? store;
  final VoidCallback? onPressed;

  @override
  State<CartIconButton> createState() => _CartIconButtonState();
}

class _CartIconButtonState extends State<CartIconButton> {
  TourCartStore get _store => widget.store ?? TourCartStore.instance;

  @override
  void initState() {
    super.initState();
    _store.syncScope();
  }

  @override
  Widget build(BuildContext context) {
    final size = widget.compact ? 36.0 : 40.0;
    return AnimatedBuilder(
      animation: _store,
      builder: (context, _) {
        final count = _store.count;
        return Stack(
          clipBehavior: Clip.none,
          children: [
            IconButton(
              tooltip: 'Giỏ tour',
              onPressed: widget.onPressed ?? () => openTourCartSheet(context),
              icon: const Icon(
                Icons.shopping_cart_outlined,
                color: Color(0xFF1F2B24),
                size: 20,
              ),
              style: IconButton.styleFrom(
                backgroundColor: Colors.white,
                minimumSize: Size(size, size),
                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                padding: EdgeInsets.zero,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(11),
                  side: const BorderSide(color: Color(0xFFDCE5DF)),
                ),
              ),
            ),
            if (count > 0)
              Positioned(
                right: -3,
                top: -3,
                child: IgnorePointer(
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 5,
                      vertical: 1.5,
                    ),
                    constraints: const BoxConstraints(
                      minWidth: 18,
                      minHeight: 16,
                    ),
                    decoration: BoxDecoration(
                      color: const Color(0xFFAB3C26),
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(color: Colors.white, width: 1.5),
                    ),
                    child: Text(
                      count > 99 ? '99+' : '$count',
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 9.5,
                        fontWeight: FontWeight.w800,
                        height: 1.1,
                      ),
                    ),
                  ),
                ),
              ),
          ],
        );
      },
    );
  }
}
