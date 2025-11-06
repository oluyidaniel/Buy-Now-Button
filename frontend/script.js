// Kapatech Demo frontend: products, localStorage cart, choose Stripe or Paystack, checkout flow
const products = [
  {id:1, title:"Classic Mug", price:1200, stock:5},
  {id:2, title:"Notebook", price:800, stock:10},
  {id:3, title:"Sticker Pack", price:300, stock:20}
];

const productList = document.getElementById('product-list');
const cartList = document.getElementById('cart-list');
const cartSummary = document.getElementById('cart-summary');
const checkoutBtn = document.getElementById('checkout-btn');
const modal = document.getElementById('checkout-modal');
const checkoutForm = document.getElementById('checkout-form');
const toast = document.getElementById('toast');

function showToast(msg){
  toast.textContent = msg;
  toast.classList.remove('hidden');
  setTimeout(()=>toast.classList.add('hidden'), 3000);
}

function saveCart(cart){ localStorage.setItem('kapatech_cart', JSON.stringify(cart)); }
function loadCart(){ return JSON.parse(localStorage.getItem('kapatech_cart')||'[]'); }

function renderProducts(){
  productList.innerHTML = '';
  products.forEach(p=>{
    const el = document.createElement('div');
    el.className = 'product';
    el.innerHTML = `<div><strong>${p.title}</strong><div style="font-size:12px;color:${getComputedStyle(document.documentElement).getPropertyValue('--muted')}">₦${p.price} • ${p.stock} in stock</div></div>
      <div><button ${p.stock<=0?'disabled':''} data-id="${p.id}">Add</button></div>`;
    productList.appendChild(el);
  });
  productList.querySelectorAll('button').forEach(b=>b.addEventListener('click', ()=> addToCart(+b.dataset.id)));
}

function addToCart(id){
  const p = products.find(x=>x.id===id);
  if(!p || p.stock<=0) return showToast('Out of stock');
  const cart = loadCart();
  const item = cart.find(i=>i.id===id);
  if(item) item.qty++;
  else cart.push({ id:p.id, title:p.title, price:p.price, qty:1 });
  saveCart(cart);
  renderCart();
  showToast('Added to cart');
}

function renderCart(){
  const cart = loadCart();
  cartList.innerHTML = '';
  if(cart.length===0){
    cartList.innerHTML = `<div style="color:${getComputedStyle(document.documentElement).getPropertyValue('--muted')}">Cart is empty</div>`;
    cartSummary.innerHTML = '';
    return;
  }
  let total = 0;
  cart.forEach(i=>{
    total += i.price * i.qty;
    const el = document.createElement('div');
    el.className = 'cart-item';
    el.innerHTML = `<div><strong>${i.title}</strong><div style="font-size:12px;color:${getComputedStyle(document.documentElement).getPropertyValue('--muted')}">₦${i.price} × ${i.qty}</div></div>
      <div><button data-id="${i.id}">-</button><button data-id="${i.id}" style="margin-left:6px">+</button></div>`;
    cartList.appendChild(el);
  });
  cartList.querySelectorAll('.cart-item button').forEach(b=>b.addEventListener('click', ()=> {
    updateQty(+b.dataset.id, b.textContent.trim()==='+'?1:-1);
  }));
  cartSummary.innerHTML = `<div style="margin-top:10px"><strong>Total: ₦${total}</strong></div>`;
}

function updateQty(id, delta){
  const cart = loadCart();
  const item = cart.find(i=>i.id===id);
  if(!item) return;
  item.qty += delta;
  if(item.qty <= 0) cart.splice(cart.indexOf(item),1);
  saveCart(cart); renderCart();
}

checkoutBtn.addEventListener('click', ()=>{
  const cart = loadCart();
  if(cart.length===0) return showToast('Cart empty');
  modal.showModal();
});

document.getElementById('cancel-checkout').addEventListener('click', ()=> modal.close());

checkoutForm.addEventListener('submit', async (e)=>{
  e.preventDefault();
  const form = new FormData(checkoutForm);
  const paymentMethod = document.querySelector('input[name="pay"]:checked').value;
  const payload = {
    customer: { name: form.get('name'), email: form.get('email'), address: form.get('address') },
    recipient: form.get('recipient'),
    cart: loadCart()
  };
  showToast('Processing...');
  try{
    if(paymentMethod === 'stripe'){
      // Create Checkout Session on server, then redirect to Stripe Checkout
      const res = await fetch('/create-checkout-session', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
      const json = await res.json();
      if(res.ok && json.url){
        // redirect to Stripe Checkout page
        window.location = json.url;
        return;
      } else {
        showToast('Stripe init failed: ' + (json.error || 'no_url'));
      }
    } else {
      // Paystack: initialize transaction and redirect to authorization_url
      const res = await fetch('/checkout-paystack', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
      const json = await res.json();
      if(res.ok && json.authorization_url){
        window.location = json.authorization_url;
        return;
      } else {
        showToast('Paystack init failed: ' + (json.error || 'unknown'));
      }
    }
  } catch(err){
    console.error(err);
    showToast('Network error');
  } finally {
    modal.close();
  }
});

// Init
renderProducts();
renderCart();
