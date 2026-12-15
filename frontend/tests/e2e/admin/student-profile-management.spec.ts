import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test.fixture';
import { navigateTo } from '../utils/navigation.helper';

async function openProfile(p:Page, existing=true){
  await navigateTo(p,'ADMIN','Students');
  await p.getByRole('row').filter({has:p.getByRole('cell',{name:existing?'ROLL001':'ROLL002',exact:true})}).getByRole('button',{name:'View student'}).click();
  await p.getByRole('button',{name:existing?'View Profile':'Create Profile',exact:true}).click();
  await expect(p.getByRole('heading',{name:'Student Profile',exact:true})).toBeVisible();
}
async function fill(p:Page){
  await p.getByLabel('Date of Birth').fill('2006-01-02');
  await p.getByLabel('Gender').selectOption('OTHER');
  await p.getByLabel('Phone Number',{exact:true}).fill('+12025550103');
  await p.getByLabel('Address',{exact:true}).fill('Synthetic E2E Address');
  await p.getByLabel('Guardian Name').fill('Test Guardian');
  await p.getByLabel('Guardian Phone').fill('+12025550104');
}
const save = (p:Page) => p.getByRole('button',{name:'Save Profile'}).click();
test('views existing profile',async({adminPage:p})=>{
  await openProfile(p); await expect(p.getByText('Demo Guardian',{exact:true})).toBeVisible();
  await expect(p.getByText('2005-05-15',{exact:true})).toBeVisible();
});
test('creates profile and verifies relationship on student details',async({adminPage:p})=>{
  await openProfile(p,false); await fill(p); await save(p);
  await expect(p.getByText('Test Guardian',{exact:true})).toBeVisible();
  await p.getByRole('button',{name:'Back',exact:true}).click();
  await expect(p.getByText('Student profile is available.',{exact:true})).toBeVisible();
  await p.getByRole('button',{name:'View Profile'}).click();
  await expect(p.getByText('Test Guardian',{exact:true})).toBeVisible();
});
test('edits guardian and contact details',async({adminPage:p})=>{
  await openProfile(p); await p.getByRole('button',{name:'Edit Profile'}).click();
  await expect(p.getByLabel('Guardian Name')).toHaveValue('Demo Guardian');
  await fill(p); await save(p);
  await expect(p.getByText('Test Guardian',{exact:true})).toBeVisible();
  await expect(p.getByText('+12025550104',{exact:true})).toBeVisible();
});
for(const [label,value,message] of [['Date of Birth','2999-01-01','Date of birth cannot be in the future'],['Phone Number','123','Enter a valid phone number'],['Guardian Phone','abc','Enter a valid phone number']]){
  test(`validates ${label}`,async({adminPage:p})=>{
    await openProfile(p,false); await fill(p); await p.getByLabel(label,{exact:true}).fill(value); await save(p);
    await expect(p.getByLabel(label,{exact:true})).toHaveAttribute('aria-invalid','true');
    await expect(p.getByText(message,{exact:true})).toBeVisible();
  });
}
test('cancels profile creation',async({adminPage:p})=>{
  await openProfile(p,false); await fill(p); await p.getByRole('button',{name:'Cancel',exact:true}).click();
  await expect(p.getByText('Student profile has not been created.',{exact:true})).toBeVisible();
});
test('cancels profile edit',async({adminPage:p})=>{
  await openProfile(p); await p.getByRole('button',{name:'Edit Profile'}).click(); await fill(p);
  await p.getByRole('button',{name:'Cancel',exact:true}).click(); await expect(p.getByText('Demo Guardian',{exact:true})).toBeVisible();
});
test('cancels profile deletion',async({adminPage:p})=>{
  await openProfile(p); await p.getByRole('button',{name:'Delete Profile'}).click();
  await p.getByRole('button',{name:'Cancel',exact:true}).click(); await expect(p.getByText('Demo Guardian',{exact:true})).toBeVisible();
});
test('deletes profile and refreshes student details',async({adminPage:p})=>{
  await openProfile(p); await p.getByRole('button',{name:'Delete Profile'}).click();
  await p.getByRole('button',{name:'Confirm Delete'}).click(); await expect(p.getByRole('button',{name:'Save Profile'})).toBeVisible();
  await p.getByRole('button',{name:'Back',exact:true}).click();
  await expect(p.getByText('Student profile has not been created.',{exact:true})).toBeVisible();
});
