import { useState, useEffect } from 'react';
import { collection, addDoc, getDocs, doc, updateDoc } from 'firebase/firestore';
import { firestore } from '../../firebase';

const BMESSENTIALS_COUNT = 6;
const BMESSENCE_COUNT = 13;

const stripHtml = (html) => {
  if (!html || typeof html !== 'string') return '';
  if (typeof document === 'undefined') {
    return html
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  return (tmp.textContent || tmp.innerText || '').trim();
};

const normalizeBmessenceModuleFromDoc = (docSnap) => {
  const m = { id: docSnap.id, ...docSnap.data() };
  if (m.type === 'slot') {
    const video = m.video || {};
    return {
      id: m.id,
      title: video.title || m.title || 'Untitled BMEssence',
      moduleOverviewHtml: video.moduleOverviewHtml ?? '',
    };
  }
  if (m.type === 'pdf') {
    return {
      id: m.id,
      title: m.title || m.video?.title || m.pdf?.fileName || 'Untitled BMEssence',
      moduleOverviewHtml:
        m.moduleOverviewHtml ??
        m.video?.moduleOverviewHtml ??
        m.skillsHtml ??
        m.video?.skillsHtml ??
        '',
    };
  }
  return {
    id: m.id,
    title: m.title || m.video?.title || m.pdf?.title || 'Untitled BMEssence',
    moduleOverviewHtml:
      m.moduleOverviewHtml ?? m.video?.moduleOverviewHtml ?? '',
  };
};

export default function AddStacks() {
  const [courses, setCourses] = useState([]);
  const [expertiesCourses, setExpertiesCourses] = useState([]);
  const [devices, setDevices] = useState([]);
  const [modules, setModules] = useState([]);
  const [bmessenceModules, setBmessenceModules] = useState([]);
  const [prebuiltStacks, setPrebuiltStacks] = useState([]);

  const [stackName, setStackName] = useState('');
  const [selectedCourses, setSelectedCourses] = useState([]);
  const [selectedExpertise, setSelectedExpertise] = useState('');
  const [selectedDevices, setSelectedDevices] = useState([]);
  const [selectedBmessentials, setSelectedBmessentials] = useState([]);
  const [selectedBmessence, setSelectedBmessence] = useState([]);
  const [editingStackId, setEditingStackId] = useState('');

  const [courseSearch, setCourseSearch] = useState('');
  const [deviceSearch, setDeviceSearch] = useState('');
  const [bmessentialsSearch, setBmessentialsSearch] = useState('');
  const [bmessenceSearch, setBmessenceSearch] = useState('');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const coursesSnap = await getDocs(collection(firestore, 'courses'));
        setCourses(coursesSnap.docs.map(doc => {
          const data = doc.data();
          return data.title || data.courseTitle || data.course || 'Untitled Course';
        }));

        const expSnap = await getDocs(collection(firestore, 'expertiesCourse'));
        setExpertiesCourses(expSnap.docs.map(doc => doc.data().title || 'Untitled'));

        const productsSnap = await getDocs(collection(firestore, 'products'));
        setDevices(productsSnap.docs.map(doc => doc.data().productName || 'Unnamed Device'));

        const modSnap = await getDocs(collection(firestore, 'bmessential_module'));
        setModules(modSnap.docs.map(doc => doc.data().video?.title || 'Untitled Module'));

        const bmeEssenceSnap = await getDocs(collection(firestore, 'bmessence_module'));
        setBmessenceModules(
          bmeEssenceSnap.docs.map((docSnap) => normalizeBmessenceModuleFromDoc(docSnap)),
        );

        const stacksSnap = await getDocs(collection(firestore, 'preBuildStacks'));
        setPrebuiltStacks(
          stacksSnap.docs.map((d) => {
            const data = d.data() || {};
            return {
              id: d.id,
              ...data,
            };
          }),
        );
      } catch (err) {
        setError('Failed to load data: ' + err.message);
      }
    };
    fetchData();
  }, []);

  const filteredCourses = courses.filter(c =>
    c.toLowerCase().includes(courseSearch.toLowerCase())
  );

  const filteredDevices = devices.filter(d =>
    d.toLowerCase().includes(deviceSearch.toLowerCase())
  );

  const filteredBmessentials = modules.filter((mod) =>
    mod.toLowerCase().includes(bmessentialsSearch.toLowerCase())
  );

  const filteredBmessence = bmessenceModules.filter((mod) => {
    const q = bmessenceSearch.toLowerCase().trim();
    if (!q) return true;
    const title = (mod.title || '').toLowerCase();
    const overview = stripHtml(mod.moduleOverviewHtml || '').toLowerCase();
    return title.includes(q) || overview.includes(q);
  });

  const toggleCourse = (course) => {
    if (selectedCourses.includes(course)) {
      setSelectedCourses(selectedCourses.filter(c => c !== course));
    } else if (selectedCourses.length < 4) {
      setSelectedCourses([...selectedCourses, course]);
    } else {
      setError('You can select up to 4 courses only');
    }
  };

  const toggleDevice = (device) => {
    if (selectedDevices.includes(device)) {
      setSelectedDevices(selectedDevices.filter(d => d !== device));
    } else if (selectedDevices.length < 10) {
      setSelectedDevices([...selectedDevices, device]);
    } else {
      setError('You can select up to 10 devices only');
    }
  };

  const toggleBmessentials = (mod) => {
    if (selectedBmessentials.includes(mod)) {
      setSelectedBmessentials(selectedBmessentials.filter((m) => m !== mod));
    } else if (selectedBmessentials.length < BMESSENTIALS_COUNT) {
      setSelectedBmessentials([...selectedBmessentials, mod]);
      setError('');
    } else {
      setError(`You can select up to ${BMESSENTIALS_COUNT} BMEssentials modules only`);
    }
  };

  const toggleBmessence = (title) => {
    if (selectedBmessence.includes(title)) {
      setSelectedBmessence(selectedBmessence.filter((m) => m !== title));
    } else if (selectedBmessence.length < BMESSENCE_COUNT) {
      setSelectedBmessence([...selectedBmessence, title]);
      setError('');
    } else {
      setError(`You can select up to ${BMESSENCE_COUNT} BMEssence modules only`);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (selectedCourses.length !== 4) return setError('Exactly 4 courses are required');
    if (!selectedExpertise) return setError('Please select 1 expertise course');
    if (selectedDevices.length !== 10) return setError('Exactly 10 devices are required');
    // if (selectedBmessentials.length !== BMESSENTIALS_COUNT) {
    //   return setError(`Exactly ${BMESSENTIALS_COUNT} BMEssentials modules are required`);
    // }
    if (selectedBmessence.length !== BMESSENCE_COUNT) {
      return setError(`Exactly ${BMESSENCE_COUNT} BMEssence modules are required`);
    }

    try {
      const payload = {
        stackName: stackName.trim() || undefined,
        courses: selectedCourses,
        expertiseCourse: selectedExpertise,
        devices: selectedDevices,
        module: selectedBmessentials[0] || undefined,
        bmessentials: selectedBmessentials,
        bmessence: selectedBmessence,
      };

      if (editingStackId) {
        await updateDoc(doc(firestore, 'preBuildStacks', editingStackId), {
          ...payload,
          updatedAt: new Date(),
        });
        setSuccess('Stack updated successfully!');
      } else {
        await addDoc(collection(firestore, 'preBuildStacks'), {
          ...payload,
          createdAt: new Date(),
        });
        setSuccess('Stack added successfully!');
      }

      const stacksSnap = await getDocs(collection(firestore, 'preBuildStacks'));
      setPrebuiltStacks(
        stacksSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() || {}),
        })),
      );

      setEditingStackId('');
      setStackName('');
      setSelectedCourses([]);
      setSelectedExpertise('');
      setSelectedDevices([]);
      setSelectedBmessentials([]);
      setSelectedBmessence([]);
      setCourseSearch('');
      setDeviceSearch('');
      setBmessentialsSearch('');
      setBmessenceSearch('');
    } catch (err) {
      setError('Failed to save stack: ' + err.message);
    }
  };

  const handleEditStack = (stack) => {
    setError('');
    setSuccess('');
    setEditingStackId(stack.id);
    setStackName(stack.stackName || '');
    setSelectedCourses(Array.isArray(stack.courses) ? stack.courses : []);
    setSelectedExpertise(stack.expertiseCourse || '');
    setSelectedDevices(Array.isArray(stack.devices) ? stack.devices : []);
    setSelectedBmessentials(
      Array.isArray(stack.bmessentials) && stack.bmessentials.length > 0
        ? stack.bmessentials
        : stack.module
          ? [stack.module]
          : [],
    );
    setSelectedBmessence(
      Array.isArray(stack.bmessence) && stack.bmessence.length > 0
        ? stack.bmessence
        : [],
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setEditingStackId('');
    setStackName('');
    setSelectedCourses([]);
    setSelectedExpertise('');
    setSelectedDevices([]);
    setSelectedBmessentials([]);
    setSelectedBmessence([]);
    setCourseSearch('');
    setDeviceSearch('');
    setBmessentialsSearch('');
    setBmessenceSearch('');
    setError('');
    setSuccess('');
  };

  return (
    <div style={{
      maxWidth: '960px',
      margin: '40px auto',
      padding: '32px',
      background: '#ffffff',
      borderRadius: '16px',
      boxShadow: '0 8px 30px rgba(0,0,0,0.08)',
      fontFamily: 'system-ui, sans-serif'
    }}>
      <h1 style={{
        textAlign: 'center',
        fontSize: '2.2rem',
        color: '#1a365d',
        marginBottom: '32px',
        fontWeight: 600
      }}>
        {editingStackId ? 'Edit Pre-Built Stack' : 'Add New Pre-Built Stack'}
      </h1>

      <div style={{ marginBottom: '28px' }}>
        <h2 style={{ marginBottom: '12px', fontSize: '1.2rem', color: '#1f2937' }}>
          Existing Pre-Built Stacks ({prebuiltStacks.length})
        </h2>
        <div style={{
          border: '1px solid #e5e7eb',
          borderRadius: '10px',
          overflow: 'hidden',
          background: '#f9fafb'
        }}>
          {prebuiltStacks.length === 0 ? (
            <div style={{ padding: '14px 16px', color: '#6b7280' }}>
              No pre-built stacks found.
            </div>
          ) : (
            prebuiltStacks.slice(0, 5).map((stack, i) => (
              <div
                key={stack.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '12px 16px',
                  borderBottom: i === Math.min(prebuiltStacks.length, 5) - 1 ? 'none' : '1px solid #eef2f7'
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, color: '#1f2937' }}>
                    {stack.stackName || `Stack ${i + 1}`}
                  </div>
                  <div style={{ color: '#6b7280', fontSize: '0.9rem' }}>
                    {Array.isArray(stack.courses) ? stack.courses.length : 0} courses • {Array.isArray(stack.devices) ? stack.devices.length : 0} devices
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleEditStack(stack)}
                  style={{
                    backgroundColor: '#0ea5e9',
                    color: 'white',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '8px 14px',
                    cursor: 'pointer',
                    fontWeight: 600
                  }}
                >
                  Edit
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {error && (
        <div style={{
          background: '#fee2e2',
          color: '#991b1b',
          padding: '12px',
          borderRadius: '8px',
          marginBottom: '24px',
          textAlign: 'center'
        }}>
          {error}
        </div>
      )}

      {success && (
        <div style={{
          background: '#d1fae5',
          color: '#065f46',
          padding: '12px',
          borderRadius: '8px',
          marginBottom: '24px',
          textAlign: 'center'
        }}>
          {success}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        {/* Stack name (optional) */}
        <div style={{ marginBottom: '24px' }}>
          <h2 style={{ marginBottom: '12px', fontSize: '1.3rem', color: '#1f2937' }}>
            Stack name (optional)
          </h2>
          <input
            type="text"
            placeholder="e.g. Clinical Engineering Stack"
            value={stackName}
            onChange={(e) => setStackName(e.target.value)}
            style={{
              width: '100%',
              padding: '12px 16px',
              fontSize: '1rem',
              border: '1px solid #d1d5db',
              borderRadius: '8px',
              boxSizing: 'border-box'
            }}
          />
        </div>
        {/* Courses */}
        <div style={{ marginBottom: '48px' }}>
          <h2 style={{ marginBottom: '12px', fontSize: '1.3rem', color: '#1f2937' }}>
            Select 4 Courses ({selectedCourses.length}/4)
          </h2>

          {/* Search Input - should always be visible */}
          <input
            type="text"
            placeholder="Search courses..."
            value={courseSearch}
            onChange={(e) => setCourseSearch(e.target.value)}
            style={{
              width: '100%',
              padding: '12px 16px',
              fontSize: '1rem',
              border: '1px solid #d1d5db',
              borderRadius: '8px',
              marginBottom: '16px',
              boxSizing: 'border-box'
            }}
          />

          {/* Selected Courses - pills */}
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '10px',
            minHeight: '44px',
            marginBottom: '16px',
            padding: '4px 0'
          }}>
            {selectedCourses.length === 0 ? (
              <div style={{ color: '#9ca3af', fontStyle: 'italic' }}>
                No courses selected yet
              </div>
            ) : (
              selectedCourses.map((course, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    backgroundColor: '#dbeafe',
                    color: '#1e40af',
                    padding: '8px 16px',
                    borderRadius: '9999px',
                    fontSize: '0.95rem',
                    gap: '8px'
                  }}
                >
                  <span>{course}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedCourses(prev => prev.filter(c => c !== course))}
                    style={{
                      background: 'none',
                      border: 'none',
                      fontSize: '1.3rem',
                      color: '#1e40af',
                      cursor: 'pointer',
                      lineHeight: 1,
                      padding: '0 4px'
                    }}
                  >
                    ×
                  </button>
                </div>
              ))
            )}
          </div>

          {/* List of courses */}
          <div style={{
            maxHeight: '220px',
            overflowY: 'auto',
            border: '1px solid #e5e7eb',
            borderRadius: '10px',
            background: '#f9fafb'
          }}>
            {filteredCourses.map((course, idx) => (
              <div
                key={idx}
                onClick={() => toggleCourse(course)}
                style={{
                  padding: '12px 20px',
                  cursor: 'pointer',
                  background: selectedCourses.includes(course) ? '#bfdbfe' : 'transparent',
                  borderBottom: '1px solid #f3f4f6'
                }}
              >
                {course}
              </div>
            ))}
            {filteredCourses.length === 0 && courseSearch && (
              <div style={{ padding: '16px', color: '#6b7280' }}>No matching courses</div>
            )}
          </div>
        </div>

        {/* Expertise Course */}
        <div style={{ marginBottom: '48px' }}>
          <h2 style={{ marginBottom: '12px', fontSize: '1.3rem', color: '#1f2937' }}>
            Expand Your Expertise Course (1)
          </h2>
          <select
            value={selectedExpertise}
            onChange={(e) => setSelectedExpertise(e.target.value)}
            style={{
              width: '100%',
              padding: '12px 16px',
              border: '1px solid #d1d5db',
              borderRadius: '8px',
              fontSize: '1rem'
            }}
          >
            <option value="">-- Select one --</option>
            {expertiesCourses.map((exp, i) => (
              <option key={i} value={exp}>{exp}</option>
            ))}
          </select>
        </div>

        {/* Devices */}
        <div style={{ marginBottom: '48px' }}>
          <h2 style={{ marginBottom: '12px', fontSize: '1.3rem', color: '#1f2937' }}>
            Select 10 Medical Devices ({selectedDevices.length}/10)
          </h2>

          <input
            type="text"
            placeholder="Search medical devices..."
            value={deviceSearch}
            onChange={(e) => setDeviceSearch(e.target.value)}
            style={{
              width: '100%',
              padding: '12px 16px',
              fontSize: '1rem',
              border: '1px solid #d1d5db',
              borderRadius: '8px',
              marginBottom: '16px',
              boxSizing: 'border-box'
            }}
          />

          {/* Selected Devices - pills */}
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '10px',
            minHeight: '44px',
            marginBottom: '16px',
            padding: '4px 0'
          }}>
            {selectedDevices.length === 0 ? (
              <div style={{ color: '#9ca3af', fontStyle: 'italic' }}>
                No devices selected yet
              </div>
            ) : (
              selectedDevices.map((device, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    backgroundColor: '#ecfdf5',
                    color: '#065f46',
                    padding: '8px 16px',
                    borderRadius: '9999px',
                    fontSize: '0.95rem',
                    gap: '8px'
                  }}
                >
                  <span>{device}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedDevices(prev => prev.filter(d => d !== device))}
                    style={{
                      background: 'none',
                      border: 'none',
                      fontSize: '1.3rem',
                      color: '#065f46',
                      cursor: 'pointer',
                      lineHeight: 1,
                      padding: '0 4px'
                    }}
                  >
                    ×
                  </button>
                </div>
              ))
            )}
          </div>

          {/* List of devices */}
          <div style={{
            maxHeight: '220px',
            overflowY: 'auto',
            border: '1px solid #e5e7eb',
            borderRadius: '10px',
            background: '#f9fafb'
          }}>
            {filteredDevices.map((device, idx) => (
              <div
                key={idx}
                onClick={() => toggleDevice(device)}
                style={{
                  padding: '12px 20px',
                  cursor: 'pointer',
                  background: selectedDevices.includes(device) ? '#a7f3d0' : 'transparent',
                  borderBottom: '1px solid #f3f4f6'
                }}
              >
                {device}
              </div>
            ))}
            {filteredDevices.length === 0 && deviceSearch && (
              <div style={{ padding: '16px', color: '#6b7280' }}>No matching devices</div>
            )}
          </div>
        </div>

        {/* BMEssentials */}
        <div style={{ marginBottom: '48px' }}>
          <h2 style={{ marginBottom: '12px', fontSize: '1.3rem', color: '#1f2937' }}>
            Select {BMESSENTIALS_COUNT} BMEssentials Modules ({selectedBmessentials.length}/{BMESSENTIALS_COUNT})
          </h2>

          <input
            type="text"
            placeholder="Search BMEssentials modules..."
            value={bmessentialsSearch}
            onChange={(e) => setBmessentialsSearch(e.target.value)}
            style={{
              width: '100%',
              padding: '12px 16px',
              fontSize: '1rem',
              border: '1px solid #d1d5db',
              borderRadius: '8px',
              marginBottom: '16px',
              boxSizing: 'border-box'
            }}
          />

          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '10px',
            minHeight: '44px',
            marginBottom: '16px',
            padding: '4px 0'
          }}>
            {selectedBmessentials.length === 0 ? (
              <div style={{ color: '#9ca3af', fontStyle: 'italic' }}>
                No BMEssentials modules selected yet
              </div>
            ) : (
              selectedBmessentials.map((mod, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    backgroundColor: '#ede9fe',
                    color: '#5b21b6',
                    padding: '8px 16px',
                    borderRadius: '9999px',
                    fontSize: '0.95rem',
                    gap: '8px'
                  }}
                >
                  <span>{mod}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedBmessentials((prev) => prev.filter((m) => m !== mod))}
                    style={{
                      background: 'none',
                      border: 'none',
                      fontSize: '1.3rem',
                      color: '#5b21b6',
                      cursor: 'pointer',
                      lineHeight: 1,
                      padding: '0 4px'
                    }}
                  >
                    ×
                  </button>
                </div>
              ))
            )}
          </div>

          <div style={{
            maxHeight: '220px',
            overflowY: 'auto',
            border: '1px solid #e5e7eb',
            borderRadius: '10px',
            background: '#f9fafb'
          }}>
            {filteredBmessentials.map((mod, idx) => (
              <div
                key={idx}
                onClick={() => toggleBmessentials(mod)}
                style={{
                  padding: '12px 20px',
                  cursor: 'pointer',
                  background: selectedBmessentials.includes(mod) ? '#ddd6fe' : 'transparent',
                  borderBottom: '1px solid #f3f4f6'
                }}
              >
                {mod}
              </div>
            ))}
            {filteredBmessentials.length === 0 && bmessentialsSearch && (
              <div style={{ padding: '16px', color: '#6b7280' }}>No matching BMEssentials modules</div>
            )}
          </div>
        </div>

        {/* BMEssence */}
        <div style={{ marginBottom: '48px' }}>
          <h2 style={{ marginBottom: '12px', fontSize: '1.3rem', color: '#1f2937' }}>
            Select {BMESSENCE_COUNT} BMEssence Modules ({selectedBmessence.length}/{BMESSENCE_COUNT})
          </h2>

          <input
            type="text"
            placeholder="Search BMEssence by title or overview..."
            value={bmessenceSearch}
            onChange={(e) => setBmessenceSearch(e.target.value)}
            style={{
              width: '100%',
              padding: '12px 16px',
              fontSize: '1rem',
              border: '1px solid #d1d5db',
              borderRadius: '8px',
              marginBottom: '16px',
              boxSizing: 'border-box'
            }}
          />

          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '10px',
            minHeight: '44px',
            marginBottom: '16px',
            padding: '4px 0'
          }}>
            {selectedBmessence.length === 0 ? (
              <div style={{ color: '#9ca3af', fontStyle: 'italic' }}>
                No BMEssence modules selected yet
              </div>
            ) : (
              selectedBmessence.map((mod, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    backgroundColor: '#fce7f3',
                    color: '#9d174d',
                    padding: '8px 16px',
                    borderRadius: '9999px',
                    fontSize: '0.95rem',
                    gap: '8px'
                  }}
                >
                  <span>{mod}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedBmessence((prev) => prev.filter((m) => m !== mod))}
                    style={{
                      background: 'none',
                      border: 'none',
                      fontSize: '1.3rem',
                      color: '#9d174d',
                      cursor: 'pointer',
                      lineHeight: 1,
                      padding: '0 4px'
                    }}
                  >
                    ×
                  </button>
                </div>
              ))
            )}
          </div>

          <div style={{
            maxHeight: '320px',
            overflowY: 'auto',
            border: '1px solid #e5e7eb',
            borderRadius: '10px',
            background: '#f9fafb'
          }}>
            {filteredBmessence.map((mod) => {
              const overviewText = stripHtml(mod.moduleOverviewHtml || '');
              const isSelected = selectedBmessence.includes(mod.title);

              return (
                <div
                  key={mod.id || mod.title}
                  onClick={() => toggleBmessence(mod.title)}
                  style={{
                    padding: '12px 20px',
                    cursor: 'pointer',
                    background: isSelected ? '#fbcfe8' : 'transparent',
                    borderBottom: '1px solid #f3f4f6'
                  }}
                >
                  <div style={{ fontWeight: 600, color: '#1f2937', lineHeight: 1.35 }}>
                    {mod.title}
                  </div>
                  {overviewText ? (
                    <div
                      style={{
                        marginTop: '6px',
                        fontSize: '0.88rem',
                        color: '#6b7280',
                        lineHeight: 1.45,
                      }}
                    >
                      {overviewText}
                    </div>
                  ) : null}
                </div>
              );
            })}
            {filteredBmessence.length === 0 && bmessenceSearch && (
              <div style={{ padding: '16px', color: '#6b7280' }}>No matching BMEssence modules</div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            type="submit"
            style={{
              width: '100%',
              padding: '16px',
              backgroundColor: '#2563eb',
              color: 'white',
              border: 'none',
              borderRadius: '10px',
              fontSize: '1.1rem',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            {editingStackId ? 'Update Stack' : 'Save Stack'}
          </button>
          {editingStackId && (
            <button
              type="button"
              onClick={handleCancelEdit}
              style={{
                padding: '16px',
                backgroundColor: '#e5e7eb',
                color: '#111827',
                border: 'none',
                borderRadius: '10px',
                fontSize: '1rem',
                fontWeight: 600,
                cursor: 'pointer',
                minWidth: '150px'
              }}
            >
              Cancel Edit
            </button>
          )}
        </div>
      </form>
    </div>
  );
}