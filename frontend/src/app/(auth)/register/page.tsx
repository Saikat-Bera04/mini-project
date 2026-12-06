'use client';

import { registerSchema, type DepartmentDto, type SectionDto } from '@/shared';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { apiClient, ApiError } from '@/lib/api/ApiClient';
import { AuthShell } from '../AuthShell';

export default function RegisterPage() {
  const [departments, setDepartments] = useState<DepartmentDto[]>([]);
  const [sections, setSections] = useState<SectionDto[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Student registration · Campus Portal';
    apiClient
      .get<{ departments: DepartmentDto[]; sections: SectionDto[] }>('/api/auth/options')
      .then((res) => {
        setDepartments(res.departments);
        setSections(res.sections);
        if (res.departments[0]) {
          setDepartmentId(res.departments[0].id);
          const firstSec = res.sections.find((s) => s.departmentId === res.departments[0]!.id);
          if (firstSec) setSectionId(firstSec.id);
        }
      })
      .catch(() => {});
  }, []);

  const filteredSections = sections.filter((s) => s.departmentId === departmentId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsed = registerSchema.safeParse({
      name,
      email,
      password,
      departmentId,
      sectionId,
      rollNumber,
      phone: phone || undefined,
    });
    if (!parsed.success) {
      const first = Object.values(parsed.error.flatten().fieldErrors).flat()[0];
      setErrorMsg(first || 'Please check your registration details');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiClient.post<{ message: string }>('/api/auth/register', parsed.data);
      setDoneMsg(res.message);
      toast.success('Registration submitted');
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell title="Open a space" subtitle="Student registration — requires admin approval.">
      {doneMsg ? (
        <div className="form">
          <p className="label" style={{ color: '#030712' }}>
            {doneMsg}
          </p>
          <div className="cta-slot" style={{ marginTop: '20px' }}>
            <Link className="cta" href="/login">
              Back to sign in
            </Link>
          </div>
        </div>
      ) : (
        <form className="form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label className="label" htmlFor="reg-name">
              Full name
            </label>
            <div className="control">
              <input
                id="reg-name"
                className="input"
                style={{ paddingLeft: 'calc(12 * var(--u))' }}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Sharma"
                required
              />
            </div>
          </div>

          <div className="field">
            <label className="label" htmlFor="reg-email">
              Email
            </label>
            <div className="control">
              <input
                id="reg-email"
                type="email"
                className="input"
                style={{ paddingLeft: 'calc(12 * var(--u))' }}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav@campus.edu"
                required
              />
            </div>
          </div>

          <div className="field">
            <label className="label" htmlFor="reg-roll">
              Student ID / Roll number
            </label>
            <div className="control">
              <input
                id="reg-roll"
                className="input"
                style={{ paddingLeft: 'calc(12 * var(--u))' }}
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                placeholder="CS24-099"
                required
              />
            </div>
          </div>

          <div className="field">
            <label className="label" htmlFor="reg-dept">
              Department
            </label>
            <div className="control">
              <select
                id="reg-dept"
                className="input"
                style={{ paddingLeft: 'calc(12 * var(--u))' }}
                value={departmentId}
                onChange={(e) => {
                  const dept = e.target.value;
                  setDepartmentId(dept);
                  const firstSec = sections.find((s) => s.departmentId === dept);
                  setSectionId(firstSec?.id ?? '');
                }}
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label className="label" htmlFor="reg-sec">
              Section
            </label>
            <div className="control">
              <select
                id="reg-sec"
                className="input"
                style={{ paddingLeft: 'calc(12 * var(--u))' }}
                value={sectionId}
                onChange={(e) => setSectionId(e.target.value)}
              >
                {filteredSections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (Sem {s.semester})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label className="label" htmlFor="reg-phone">
              Phone (optional)
            </label>
            <div className="control">
              <input
                id="reg-phone"
                className="input"
                style={{ paddingLeft: 'calc(12 * var(--u))' }}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
              />
            </div>
          </div>

          <div className="field">
            <label className="label" htmlFor="reg-password">
              Password
            </label>
            <div className="control">
              <input
                id="reg-password"
                type="password"
                className="input"
                style={{ paddingLeft: 'calc(12 * var(--u))' }}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                required
              />
            </div>
            {errorMsg && (
              <p className="label login-alert" role="alert">
                {errorMsg}
              </p>
            )}
          </div>

          <div className="cta-slot">
            <button className="cta" type="submit" disabled={submitting}>
              {submitting ? 'Submitting…' : 'Request access'}
            </button>
          </div>
        </form>
      )}

      <p className="switch">
        Already have an account? <Link href="/login">Sign in</Link>
      </p>
    </AuthShell>
  );
}
