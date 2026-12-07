import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useCurrency } from '../context/CurrencyContext';
import { useRouter } from '../context/RouterContext';
import { calculateCartTotals } from '../utils/commerce';
import { ResilientImage } from './ResilientImage';

export const CartDrawer: React.FC = () => {
  const { cart, cartOpen, setCartOpen, updateCartQuantity, removeFromCart } = useStore();
  const { currency, usdToInr, formatPrice, formatNative } = useCurrency();
  const { navigate } = useRouter();

  const defaultCountry = currency === 'INR' ? 'India' : 'United States';
  const totals = calculateCartTotals(cart, currency, usdToInr, defaultCountry, null);

  return (
    <AnimatePresence>
      {cartOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setCartOpen(false)}
            className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]"
            aria-hidden="true"
          />

          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Shopping bag"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
            className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-md bg-[#FAFAF8] border-l border-[#E6E2DA] flex flex-col shadow-2xl"
          >
            <div className="px-6 py-5 border-b border-[#E6E2DA] flex items-center justify-between bg-white">
              <div>
                <h2 className="font-display text-2xl font-medium text-[#0B0B0D]">Shopping Bag</h2>
                <p className="text-xs text-[#52504C] mt-0.5 tabular-nums">
                  {cart.reduce((s, i) => s + i.quantity, 0)} item(s) · Priced in {currency}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close shopping bag"
                className="p-2 text-[#52504C] hover:text-[#0B0B0D] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {cart.length > 0 && (
              <div className="px-6 py-3 bg-[#F2EFE9] border-b border-[#E6E2DA] text-xs text-[#3A3835]">
                {totals.freeShippingRemaining <= 0 ? (
                  <span>Complimentary express delivery unlocked for {defaultCountry}.</span>
                ) : (
                  <span>
                    Add <strong className="font-mono-num">{formatNative(totals.freeShippingRemaining)}</strong> more
                    for complimentary delivery.
                  </span>
                )}
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-16 space-y-4">
                  <ShoppingBag className="w-10 h-10 text-[#B8934A]/70 stroke-[1.4]" aria-hidden="true" />
                  <div className="space-y-1">
                    <p className="font-display text-2xl text-[#0B0B0D]">Your bag is empty</p>
                    <p className="text-sm text-[#52504C] max-w-xs">
                      Explore curated timepieces, audio instruments, and architectural essentials.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      navigate('/collections');
                    }}
                    className="px-6 py-2.5 bg-[#0B0B0D] text-white text-xs font-medium tracking-wide hover:bg-[#232327] transition-colors cursor-pointer"
                  >
                    Explore Collections
                  </button>
                </div>
              ) : (
                cart.map((item) => (
                  <div
                    key={`${item.productId}-${item.selectedSize}-${item.selectedColor}`}
                    className="flex gap-4 bg-white border border-[#E6E2DA] p-3.5"
                  >
                    <div className="w-20 h-20 bg-[#F2EFE9] shrink-0 overflow-hidden">
                      <ResilientImage
                        src={item.image}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <a
                            href={`/product/${item.slug}`}
                            onClick={(e) => {
                              e.preventDefault();
                              setCartOpen(false);
                              navigate(`/product/${item.slug}`);
                            }}
                            className="text-sm font-medium text-[#0B0B0D] hover:text-[#B8934A] line-clamp-1"
                          >
                            {item.name}
                          </a>
                          <p className="text-xs text-[#6B6760] mt-0.5">
                            {item.selectedSize} · {item.selectedColor}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            removeFromCart(item.productId, item.selectedSize, item.selectedColor)
                          }
                          aria-label={`Remove ${item.name} from bag`}
                          className="p-1 text-[#78746C] hover:text-[#A33B2E] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between mt-3">
                        <div className="inline-flex items-center border border-[#E6E2DA]">
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQuantity(
                                item.productId,
                                item.selectedSize,
                                item.selectedColor,
                                item.quantity - 1
                              )
                            }
                            aria-label={`Decrease quantity of ${item.name}`}
                            className="w-7 h-7 flex items-center justify-center text-[#0B0B0D] hover:bg-[#F2EFE9] cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-8 text-center font-mono-num text-xs text-[#0B0B0D]">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQuantity(
                                item.productId,
                                item.selectedSize,
                                item.selectedColor,
                                item.quantity + 1
                              )
                            }
                            aria-label={`Increase quantity of ${item.name}`}
                            className="w-7 h-7 flex items-center justify-center text-[#0B0B0D] hover:bg-[#F2EFE9] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <span className="font-mono-num text-sm font-medium text-[#0B0B0D]">
                          {formatPrice(item.priceINR * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-6 bg-white border-t border-[#E6E2DA] space-y-4">
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#52504C]">
                    <span>Subtotal</span>
                    <span className="font-mono-num text-[#0B0B0D]">{formatNative(totals.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-[#52504C]">
                    <span>Estimated Shipping ({defaultCountry})</span>
                    <span className="font-mono-num text-[#0B0B0D]">
                      {totals.shippingFee === 0 ? 'Complimentary' : formatNative(totals.shippingFee)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[#F2EFE9] font-medium text-[#0B0B0D]">
                    <span>Estimated Total</span>
                    <span className="font-mono-num text-base">{formatNative(totals.total)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setCartOpen(false);
                    navigate('/checkout');
                  }}
                  className="w-full py-3.5 px-5 bg-[#0B0B0D] text-white text-sm font-medium flex items-center justify-center gap-2 hover:bg-[#232327] transition-colors cursor-pointer"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};
