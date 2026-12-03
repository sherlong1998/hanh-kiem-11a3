/* Lớp lưu trữ: 2 chế độ
 *  - LocalStore: lưu trong trình duyệt (chế độ thử / xem trước)
 *  - FirebaseStore: đăng nhập thật + dữ liệu dùng chung (khi đã cấu hình firebase-config.js)
 * Cả hai có cùng giao diện để app.js không cần biết đang dùng chế độ nào.
 */
(function () {
  const DEFAULT_SETTINGS = {
    base: 100,          // điểm nền mỗi tháng của mỗi học sinh
    bonusCap: 20,       // điểm cộng tối đa được tính mỗi tháng
    minScore: 0,        // điểm tháng không thấp hơn
    good: 75, fair: 50, pass: 25, // mốc xếp loại: Tốt / Khá / Đạt (dưới mốc Đạt = Chưa đạt)
    teamBase: 1000,     // điểm thi đua mỗi tổ mỗi tháng
    teamBonus: false,   // có cộng điểm việc tốt của thành viên vào tổ không
    teams: 4,
    week1: '2026-09-07',
    startYear: 2026
  };

  function buildMeta(seed) {
    return {
      cls: seed.cls, year: seed.year, teacher: seed.teacher,
      students: seed.students.map(s => ({ ...s, active: true })),
      catalog: seed.catalog,
      settings: { ...DEFAULT_SETTINGS },
      roles: {}, names: {}, rosterVersion: seed.rosterVersion || 1
    };
  }
  function seedLogs(seed) {
    return seed.logs.map(l => ({ ...l, kind: 'student', by: 'Nhập từ Excel', at: 0 }));
  }
  // Khi danh sách tổ trong seed.js được cập nhật (rosterVersion tăng), áp danh sách mới
  // vào dữ liệu đã lưu nhưng giữ nguyên toàn bộ nhật ký.
  function rosterUpdate(meta) {
    const v = window.SEED.rosterVersion || 1;
    if ((meta.rosterVersion || 1) >= v) return null;
    const keep = (meta.students || []).filter(s => !window.SEED.students.some(n => n.id === s.id) && s.id.length > 4);
    return { students: [...window.SEED.students.map(s => ({ ...s, active: true })), ...keep], rosterVersion: v };
  }
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  async function sha256(text) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }

  /* ------------------------------------------------------------ LOCAL */
  const K_DATA = 'hk11a3.data.v1', K_USERS = 'hk11a3.users.v1', K_SESSION = 'hk11a3.session';

  const LocalStore = {
    mode: 'local',
    user: null,
    _subs: [], _authSubs: [],
    async init() {
      if (!localStorage.getItem(K_DATA)) this._reset();
      const d0 = this._data(), up = rosterUpdate(d0.meta);
      if (up) { Object.assign(d0.meta, up); localStorage.setItem(K_DATA, JSON.stringify(d0)); }
      // Tài khoản GVCN của chế độ thử. Chỉ lưu mã băm, mật khẩu không nằm trong mã nguồn.
      const GVCN_HASH = 'd4235ee4758242ba72eb03fd7da5b6984e88db6b6c1c9acecd678051973ea420';
      const OLD_HASH = 'ca2e9e520d1dfe9220e9b992b2a2d41a11ac7a0fd88ab09e3175ff0a594914a5'; // mật khẩu cũ đã công khai, bị thay
      let users0 = JSON.parse(localStorage.getItem(K_USERS) || 'null');
      if (!users0) users0 = { gvcn: { name: 'GVCN Lê Tiến Long', role: 'admin', hash: GVCN_HASH } };
      Object.values(users0).forEach(u => { if (u.hash === OLD_HASH) { u.hash = GVCN_HASH; localStorage.removeItem(K_SESSION); } });
      localStorage.setItem(K_USERS, JSON.stringify(users0));
      const sess = JSON.parse(sessionStorage.getItem(K_SESSION) || localStorage.getItem(K_SESSION) || 'null');
      const users = this._users();
      if (sess && users[sess]) this.user = { id: sess, name: users[sess].name, role: users[sess].role };
      this._ready = true;
      this._emit();
      this._authSubs.forEach(f => f(this.user));
    },
    _reset() {
      localStorage.setItem(K_DATA, JSON.stringify({ meta: buildMeta(window.SEED), logs: seedLogs(window.SEED) }));
    },
    _data() { return JSON.parse(localStorage.getItem(K_DATA)); },
    _save(d) { localStorage.setItem(K_DATA, JSON.stringify(d)); this._emit(); },
    _users() { return JSON.parse(localStorage.getItem(K_USERS) || '{}'); },
    _saveUsers(u) { localStorage.setItem(K_USERS, JSON.stringify(u)); },
    _emit() { const d = this._data(); this._subs.forEach(f => f(d)); },
    onAuth(f) { this._authSubs.push(f); },
    subscribe(f) { this._subs.push(f); if (this._ready) f(this._data()); },
    async login(username, pass) {
      username = username.trim().toLowerCase();
      const u = this._users()[username];
      if (!u || u.hash !== await sha256(username + ':' + pass)) throw new Error('Sai tên đăng nhập hoặc mật khẩu.');
      localStorage.setItem(K_SESSION, JSON.stringify(username));
      this.user = { id: username, name: u.name, role: u.role };
      this._authSubs.forEach(f => f(this.user));
    },
    async logout() {
      localStorage.removeItem(K_SESSION); this.user = null;
      this._authSubs.forEach(f => f(null));
    },
    async addLogs(arr) {
      const d = this._data();
      arr.forEach(l => d.logs.push({ ...l, id: uid(), by: this.user.name, at: Date.now() }));
      this._save(d);
    },
    async updateLog(id, patch) {
      const d = this._data(); const l = d.logs.find(x => x.id === id);
      if (l) Object.assign(l, patch, { editedBy: this.user.name });
      this._save(d);
    },
    async deleteLog(id) { const d = this._data(); d.logs = d.logs.filter(x => x.id !== id); this._save(d); },
    async saveMeta(patch) { const d = this._data(); Object.assign(d.meta, patch); this._save(d); },
    async replaceAll(data) { localStorage.setItem(K_DATA, JSON.stringify(data)); this._emit(); },
    async resetToSeed() { this._reset(); this._emit(); },
    // tài khoản
    async listUsers() {
      return Object.entries(this._users()).map(([id, u]) => ({ id, name: u.name, role: u.role }));
    },
    async createUser(id, pass, role, name) {
      id = id.trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,}$/.test(id)) throw new Error('Tên đăng nhập chỉ gồm chữ không dấu, số, dấu chấm, gạch (ít nhất 3 ký tự).');
      if (pass.length < 6) throw new Error('Mật khẩu cần ít nhất 6 ký tự.');
      const u = this._users(); if (u[id]) throw new Error('Tên đăng nhập đã tồn tại.');
      u[id] = { name: name || id, role, hash: await sha256(id + ':' + pass) }; this._saveUsers(u);
    },
    async setRole(id, role) { const u = this._users(); if (u[id]) { u[id].role = role; this._saveUsers(u); } },
    async removeUser(id) {
      if (id === this.user.id) throw new Error('Không thể xóa tài khoản đang đăng nhập.');
      const u = this._users(); delete u[id]; this._saveUsers(u);
    },
    async changePassword(oldPass, newPass) {
      const u = this._users(); const me = u[this.user.id];
      if (me.hash !== await sha256(this.user.id + ':' + oldPass)) throw new Error('Mật khẩu cũ không đúng.');
      if (newPass.length < 6) throw new Error('Mật khẩu mới cần ít nhất 6 ký tự.');
      me.hash = await sha256(this.user.id + ':' + newPass); this._saveUsers(u);
    }
  };

  /* --------------------------------------------------------- FIREBASE
   * hk/meta, hk_logs : ai cũng đọc được (xem không cần đăng nhập)
   * hk/acl           : danh sách tài khoản + quyền, chỉ người đã được cấp quyền mới đọc
   */
  const V = '10.12.2', CDN = `https://www.gstatic.com/firebasejs/${V}/`;
  const FirebaseStore = {
    mode: 'firebase',
    user: null,
    _subs: [], _authSubs: [], _data: { meta: null, logs: [] }, _acl: { roles: {}, names: {} }, _aclUnsub: null,
    async init() {
      const [appM, authM, fsM] = await Promise.all([
        import(CDN + 'firebase-app.js'), import(CDN + 'firebase-auth.js'), import(CDN + 'firebase-firestore.js')
      ]);
      this.m = { ...appM, ...authM, ...fsM };
      this.app = appM.initializeApp(window.FIREBASE_CONFIG);
      this.auth = authM.getAuth(this.app);
      this.db = fsM.getFirestore(this.app);
      this.admin = (window.ADMIN_EMAIL || '').trim().toLowerCase();
      this._startPublic();
      authM.onAuthStateChanged(this.auth, async fbUser => {
        if (this._aclUnsub) { this._aclUnsub(); this._aclUnsub = null; }
        if (!fbUser) { this.user = null; this._authSubs.forEach(f => f(null)); return; }
        try { await this._afterLogin(fbUser); }
        catch (e) {
          console.error(e);
          this.user = null;
          await this.m.signOut(this.auth);
          this._authSubs.forEach(f => f(null, 'Tài khoản này chưa được giáo viên cấp quyền.'));
        }
      });
    },
    _email(id) { id = id.trim().toLowerCase(); return id.includes('@') ? id : id + '@' + (window.USERNAME_DOMAIN || '11a3.hk'); },
    _startPublic() {
      const { doc, collection, onSnapshot } = this.m;
      let gotMeta = false, gotLogs = false;
      const emit = () => { if (gotMeta && gotLogs) this._subs.forEach(f => f(this._data)); };
      onSnapshot(doc(this.db, 'hk', 'meta'), s => { this._data.meta = s.exists() ? s.data() : null; gotMeta = true; emit(); });
      onSnapshot(collection(this.db, 'hk_logs'), s => {
        this._data.logs = s.docs.map(d => ({ ...d.data(), id: d.id })); gotLogs = true; emit();
      });
    },
    async _afterLogin(fbUser) {
      const { doc, getDoc, setDoc, writeBatch, onSnapshot } = this.m;
      const email = (fbUser.email || '').toLowerCase(), owner = email === this.admin;
      const aclRef = doc(this.db, 'hk', 'acl'), metaRef = doc(this.db, 'hk', 'meta');
      let aclSnap = await getDoc(aclRef); // lỗi nếu tài khoản chưa được cấp quyền
      if (!aclSnap.exists()) {
        if (!owner) throw new Error('no-acl');
        await setDoc(aclRef, { roles: { [email]: 'admin' }, names: { [email]: 'GVCN ' + (window.SEED.teacher || '') } });
        aclSnap = await getDoc(aclRef);
      }
      const acl = aclSnap.data();
      const role = owner ? 'admin' : (acl.roles || {})[email];
      if (!role) throw new Error('no-role');
      const metaSnap = await getDoc(metaRef);
      if (!metaSnap.exists() && owner) {
        // Lần đăng nhập đầu tiên của GVCN: khởi tạo dữ liệu từ Excel
        const meta = buildMeta(window.SEED); delete meta.roles; delete meta.names;
        await setDoc(metaRef, meta);
        const logs = seedLogs(window.SEED);
        for (let i = 0; i < logs.length; i += 400) {
          const b = writeBatch(this.db);
          logs.slice(i, i + 400).forEach(l => b.set(doc(this.db, 'hk_logs', l.id), l));
          await b.commit();
        }
      } else if (metaSnap.exists() && owner) {
        const up = rosterUpdate(metaSnap.data());
        if (up) await this.m.updateDoc(metaRef, up);
      }
      this._acl = acl;
      this.user = { id: email, name: (acl.names || {})[email] || email.split('@')[0], role };
      this._aclUnsub = onSnapshot(aclRef, s => { if (s.exists()) this._acl = s.data(); });
      this._authSubs.forEach(f => f(this.user));
    },
    onAuth(f) { this._authSubs.push(f); },
    subscribe(f) { this._subs.push(f); },
    async login(id, pass) {
      try { await this.m.signInWithEmailAndPassword(this.auth, this._email(id), pass); }
      catch (e) {
        if (/too-many-requests/.test(e.code)) throw new Error('Đăng nhập sai quá nhiều lần, thử lại sau ít phút.');
        throw new Error('Sai tên đăng nhập hoặc mật khẩu.');
      }
    },
    async logout() { await this.m.signOut(this.auth); },
    async addLogs(arr) {
      const { writeBatch, doc, collection } = this.m;
      const b = writeBatch(this.db);
      arr.forEach(l => b.set(doc(collection(this.db, 'hk_logs')), { ...l, by: this.user.name, at: Date.now() }));
      await b.commit();
    },
    async updateLog(id, patch) { await this.m.updateDoc(this.m.doc(this.db, 'hk_logs', id), { ...patch, editedBy: this.user.name }); },
    async deleteLog(id) { await this.m.deleteDoc(this.m.doc(this.db, 'hk_logs', id)); },
    async saveMeta(patch) { await this.m.updateDoc(this.m.doc(this.db, 'hk', 'meta'), patch); },
    async replaceAll(data) {
      const { writeBatch, doc, setDoc } = this.m;
      const meta = { ...data.meta }; delete meta.roles; delete meta.names;
      await setDoc(doc(this.db, 'hk', 'meta'), meta);
      const ops = [...this._data.logs.map(l => ['del', l]), ...data.logs.map(l => ['set', l])];
      for (let i = 0; i < ops.length; i += 400) {
        const b = writeBatch(this.db);
        ops.slice(i, i + 400).forEach(([op, l]) => op === 'del' ? b.delete(doc(this.db, 'hk_logs', l.id)) : b.set(doc(this.db, 'hk_logs', l.id || uid()), l));
        await b.commit();
      }
    },
    async resetToSeed() { await this.replaceAll({ meta: buildMeta(window.SEED), logs: seedLogs(window.SEED) }); },
    async _saveAcl(patch) { await this.m.updateDoc(this.m.doc(this.db, 'hk', 'acl'), patch); },
    async listUsers() {
      const a = this._acl;
      return Object.entries(a.roles || {}).map(([id, role]) => ({ id, role, name: (a.names || {})[id] || id }));
    },
    async createUser(id, pass, role, name) {
      if (pass.length < 6) throw new Error('Mật khẩu cần ít nhất 6 ký tự.');
      const email = this._email(id);
      // dùng một phiên Firebase phụ để tạo tài khoản mà không làm GVCN bị đăng xuất
      const sec = this.m.initializeApp(window.FIREBASE_CONFIG, 'sec-' + uid());
      const secAuth = this.m.getAuth(sec);
      try { await this.m.createUserWithEmailAndPassword(secAuth, email, pass); }
      catch (e) {
        if (!/email-already-in-use/.test(e.code)) throw new Error('Không tạo được tài khoản: ' + e.code);
      } finally { await this.m.signOut(secAuth).catch(() => {}); await this.m.deleteApp(sec); }
      const a = this._acl;
      await this._saveAcl({ roles: { ...a.roles, [email]: role }, names: { ...(a.names || {}), [email]: name || id } });
    },
    async setRole(id, role) { await this._saveAcl({ roles: { ...this._acl.roles, [id]: role } }); },
    async removeUser(id) {
      if (id === this.admin) throw new Error('Không thể xóa tài khoản GVCN chính.');
      const roles = { ...this._acl.roles }; delete roles[id];
      await this._saveAcl({ roles });
    },
    async changePassword(oldPass, newPass) {
      const u = this.auth.currentUser;
      const cred = this.m.EmailAuthProvider.credential(u.email, oldPass);
      try { await this.m.reauthenticateWithCredential(u, cred); } catch { throw new Error('Mật khẩu cũ không đúng.'); }
      await this.m.updatePassword(u, newPass);
    }
  };

  window.Store = window.FIREBASE_CONFIG ? FirebaseStore : LocalStore;
  window.uid = uid;
})();
